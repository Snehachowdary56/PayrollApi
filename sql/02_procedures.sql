-- T-SQL stored procedures. The pay rules match PayrollCalculator.cs:
-- overtime is per calendar week (Monday to Sunday); hours above the threshold are paid at the multiplier;
-- amounts are rounded to cents (half away from zero); tax is a flat rate on gross pay.

-- Monday of the week that contains @d, whatever the server's DATEFIRST setting is.
CREATE OR ALTER FUNCTION dbo.fn_WeekStart (@d DATE)
RETURNS DATE
WITH SCHEMABINDING
AS
BEGIN
    RETURN DATEADD(DAY, -((DATEPART(WEEKDAY, @d) + @@DATEFIRST - 2) % 7), @d);
END;
GO

-- Pay stub for one employee and period.
CREATE OR ALTER PROCEDURE dbo.usp_CalculatePayStub
    @EmployeeId     INT,
    @PeriodStart    DATE,
    @PeriodEnd      DATE,
    @Threshold      DECIMAL(5,2) = 40,
    @OvertimeRate   DECIMAL(5,2) = 1.5,
    @TaxRate        DECIMAL(5,4) = 0.20
AS
BEGIN
    SET NOCOUNT ON;

    IF @PeriodEnd < @PeriodStart
        THROW 50001, 'Period end must be on or after period start.', 1;

    DECLARE @Rate DECIMAL(10,2) = (SELECT HourlyRate FROM dbo.Employees WHERE Id = @EmployeeId);
    IF @Rate IS NULL
        THROW 50002, 'Employee not found.', 1;

    WITH Weeks AS (
        SELECT dbo.fn_WeekStart(t.WorkDate) AS WeekStart, SUM(t.HoursWorked) AS WeekHours
        FROM dbo.TimesheetEntries AS t
        WHERE t.EmployeeId = @EmployeeId AND t.WorkDate BETWEEN @PeriodStart AND @PeriodEnd
        GROUP BY dbo.fn_WeekStart(t.WorkDate)
    ),
    Hours AS (
        SELECT
            ISNULL(SUM(CASE WHEN WeekHours > @Threshold THEN @Threshold ELSE WeekHours END), 0) AS RegularHours,
            ISNULL(SUM(CASE WHEN WeekHours > @Threshold THEN WeekHours - @Threshold ELSE 0 END), 0) AS OvertimeHours
        FROM Weeks
    ),
    Pay AS (
        SELECT RegularHours, OvertimeHours,
               ROUND(RegularHours * @Rate, 2) AS RegularPay,
               ROUND(OvertimeHours * @Rate * @OvertimeRate, 2) AS OvertimePay
        FROM Hours
    )
    SELECT
        @PeriodStart AS PeriodStart,
        @PeriodEnd   AS PeriodEnd,
        CAST(RegularHours  AS DECIMAL(10,2)) AS RegularHours,
        CAST(OvertimeHours AS DECIMAL(10,2)) AS OvertimeHours,
        CAST(RegularPay    AS DECIMAL(12,2)) AS RegularPay,
        CAST(OvertimePay   AS DECIMAL(12,2)) AS OvertimePay,
        CAST(RegularPay + OvertimePay AS DECIMAL(12,2)) AS GrossPay,
        CAST(ROUND((RegularPay + OvertimePay) * @TaxRate, 2) AS DECIMAL(12,2)) AS TaxDeduction,
        CAST(RegularPay + OvertimePay - ROUND((RegularPay + OvertimePay) * @TaxRate, 2) AS DECIMAL(12,2)) AS NetPay
    FROM Pay;
END;
GO

-- Hours and gross pay per department for a period (overtime still worked out per employee per week).
CREATE OR ALTER PROCEDURE dbo.usp_DepartmentPaySummary
    @PeriodStart    DATE,
    @PeriodEnd      DATE,
    @Threshold      DECIMAL(5,2) = 40,
    @OvertimeRate   DECIMAL(5,2) = 1.5
AS
BEGIN
    SET NOCOUNT ON;

    WITH Weeks AS (
        SELECT t.EmployeeId, dbo.fn_WeekStart(t.WorkDate) AS WeekStart, SUM(t.HoursWorked) AS WeekHours
        FROM dbo.TimesheetEntries AS t
        WHERE t.WorkDate BETWEEN @PeriodStart AND @PeriodEnd
        GROUP BY t.EmployeeId, dbo.fn_WeekStart(t.WorkDate)
    ),
    PerEmployee AS (
        SELECT w.EmployeeId,
               SUM(CASE WHEN w.WeekHours > @Threshold THEN @Threshold ELSE w.WeekHours END) AS RegularHours,
               SUM(CASE WHEN w.WeekHours > @Threshold THEN w.WeekHours - @Threshold ELSE 0 END) AS OvertimeHours
        FROM Weeks AS w
        GROUP BY w.EmployeeId
    )
    SELECT
        e.Department,
        COUNT(*) AS Employees,
        CAST(SUM(p.RegularHours)  AS DECIMAL(10,2)) AS RegularHours,
        CAST(SUM(p.OvertimeHours) AS DECIMAL(10,2)) AS OvertimeHours,
        CAST(SUM(ROUND(p.RegularHours * e.HourlyRate, 2) + ROUND(p.OvertimeHours * e.HourlyRate * @OvertimeRate, 2))
             AS DECIMAL(12,2)) AS GrossPay
    FROM PerEmployee AS p
    JOIN dbo.Employees AS e ON e.Id = p.EmployeeId
    GROUP BY e.Department
    ORDER BY GrossPay DESC, e.Department;
END;
GO

-- Add or update one day's hours, with validation and a transaction.
CREATE OR ALTER PROCEDURE dbo.usp_UpsertTimesheetEntry
    @EmployeeId INT,
    @WorkDate   DATE,
    @Hours      DECIMAL(5,2)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @Hours < 0 OR @Hours > 24
        THROW 50003, 'Hours must be between 0 and 24.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.Employees WHERE Id = @EmployeeId)
        THROW 50002, 'Employee not found.', 1;

    BEGIN TRANSACTION;
        UPDATE dbo.TimesheetEntries WITH (UPDLOCK, SERIALIZABLE)
           SET HoursWorked = @Hours
         WHERE EmployeeId = @EmployeeId AND WorkDate = @WorkDate;

        IF @@ROWCOUNT = 0
            INSERT dbo.TimesheetEntries (EmployeeId, WorkDate, HoursWorked)
            VALUES (@EmployeeId, @WorkDate, @Hours);
    COMMIT TRANSACTION;

    SELECT Id, EmployeeId, WorkDate, HoursWorked
    FROM dbo.TimesheetEntries
    WHERE EmployeeId = @EmployeeId AND WorkDate = @WorkDate;
END;
GO
