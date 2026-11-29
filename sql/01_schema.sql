-- SQL Server schema for the payroll app (same rules as the Entity Framework model).
IF OBJECT_ID('dbo.TimesheetEntries', 'U') IS NOT NULL DROP TABLE dbo.TimesheetEntries;
IF OBJECT_ID('dbo.Employees', 'U') IS NOT NULL DROP TABLE dbo.Employees;
GO

CREATE TABLE dbo.Employees (
    Id          INT IDENTITY(1,1) PRIMARY KEY,
    FirstName   NVARCHAR(100) NOT NULL,
    LastName    NVARCHAR(100) NOT NULL,
    Email       NVARCHAR(200) NOT NULL CONSTRAINT UQ_Employees_Email UNIQUE,
    Department  NVARCHAR(100) NOT NULL CONSTRAINT DF_Employees_Department DEFAULT ('General'),
    HourlyRate  DECIMAL(10,2) NOT NULL CONSTRAINT CK_Employees_HourlyRate CHECK (HourlyRate > 0),
    HireDate    DATE NOT NULL
);
GO

CREATE TABLE dbo.TimesheetEntries (
    Id          INT IDENTITY(1,1) PRIMARY KEY,
    EmployeeId  INT NOT NULL
        CONSTRAINT FK_Timesheet_Employee REFERENCES dbo.Employees(Id) ON DELETE CASCADE,
    WorkDate    DATE NOT NULL,
    HoursWorked DECIMAL(5,2) NOT NULL CONSTRAINT CK_Timesheet_Hours CHECK (HoursWorked BETWEEN 0 AND 24),
    CONSTRAINT UQ_Timesheet_EmployeeDay UNIQUE (EmployeeId, WorkDate)
);
GO

CREATE INDEX IX_Timesheet_WorkDate ON dbo.TimesheetEntries (WorkDate) INCLUDE (EmployeeId, HoursWorked);
GO
