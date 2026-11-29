using System.Data;
using Microsoft.Data.SqlClient;
using PayrollApi.Services;

namespace PayrollApi.SqlServerTests;

/// <summary>
/// The T-SQL stored procedures must give exactly the same pay as the C# PayrollCalculator.
/// </summary>
[Collection("sqlserver")]
public class StoredProcedureTests(SqlServerFixture db)
{
    private static readonly PayrollCalculator Calc = new(new PayrollOptions());

    private int AddEmployee(SqlConnection c, string email, string dept, decimal rate)
    {
        using var cmd = new SqlCommand(
            "INSERT dbo.Employees (FirstName, LastName, Email, Department, HourlyRate, HireDate) " +
            "OUTPUT INSERTED.Id VALUES ('Test', 'Person', @e, @d, @r, '2025-01-06')", c);
        cmd.Parameters.AddWithValue("@e", email);
        cmd.Parameters.AddWithValue("@d", dept);
        cmd.Parameters.AddWithValue("@r", rate);
        return (int)cmd.ExecuteScalar()!;
    }

    private static void Upsert(SqlConnection c, int emp, DateOnly day, decimal hours)
    {
        using var cmd = new SqlCommand("dbo.usp_UpsertTimesheetEntry", c) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.AddWithValue("@EmployeeId", emp);
        cmd.Parameters.AddWithValue("@WorkDate", day.ToDateTime(TimeOnly.MinValue));
        cmd.Parameters.AddWithValue("@Hours", hours);
        cmd.ExecuteNonQuery();
    }

    private static PayStub PayStubFromSql(SqlConnection c, int emp, DateOnly from, DateOnly to)
    {
        using var cmd = new SqlCommand("dbo.usp_CalculatePayStub", c) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.AddWithValue("@EmployeeId", emp);
        cmd.Parameters.AddWithValue("@PeriodStart", from.ToDateTime(TimeOnly.MinValue));
        cmd.Parameters.AddWithValue("@PeriodEnd", to.ToDateTime(TimeOnly.MinValue));
        using var r = cmd.ExecuteReader();
        Assert.True(r.Read());
        return new PayStub(from, to, r.GetDecimal(2), r.GetDecimal(3), r.GetDecimal(4), r.GetDecimal(5),
                           r.GetDecimal(6), r.GetDecimal(7), r.GetDecimal(8));
    }

    public static TheoryData<string, decimal, decimal[]> Cases => new()
    {
        // name, hourly rate, hours for 14 days starting Monday 2026-01-05
        { "no overtime", 25.00m, [8, 8, 8, 8, 8, 0, 0, 8, 8, 8, 8, 8, 0, 0] },
        { "overtime in week 1 only", 31.37m, [10, 10, 10, 10, 10, 5, 0, 8, 8, 8, 8, 8, 0, 0] },
        { "weekend work counts in its own week", 19.99m, [0, 0, 0, 0, 12, 12, 12, 12, 12, 12, 12, 0, 0, 0] },
        { "rounding to cents", 17.333m, [7.25m, 7.75m, 9.5m, 0, 0, 0, 0, 11.25m, 11.25m, 11.25m, 11.25m, 11.25m, 3, 0] },
        { "empty period", 30.00m, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    };

    [Theory]
    [MemberData(nameof(Cases))]
    public void Stored_procedure_matches_csharp_calculator(string name, decimal rate, decimal[] hours)
    {
        using var c = db.Open();
        rate = Math.Round(rate, 2); // the table stores the rate in cents, like the API does
        var emp = AddEmployee(c, $"{Guid.NewGuid():N}@example.com", "Test", rate);
        var start = new DateOnly(2026, 1, 5);
        var days = new List<WorkedDay>();
        for (int i = 0; i < hours.Length; i++)
        {
            if (hours[i] == 0) continue;
            Upsert(c, emp, start.AddDays(i), hours[i]);
            days.Add(new WorkedDay(start.AddDays(i), hours[i]));
        }
        var end = start.AddDays(13);

        var expected = Calc.Calculate(rate, days, start, end);
        var actual = PayStubFromSql(c, emp, start, end);

        Assert.True(expected == actual, $"{name}: C# {expected} vs SQL {actual}");
    }

    [Fact]
    public void Period_that_starts_mid_week_only_counts_days_inside_it()
    {
        using var c = db.Open();
        var emp = AddEmployee(c, $"{Guid.NewGuid():N}@example.com", "Test", 20m);
        var monday = new DateOnly(2026, 2, 2);
        var days = Enumerable.Range(0, 7).Select(i => new WorkedDay(monday.AddDays(i), 9m)).ToList();
        foreach (var d in days) Upsert(c, emp, d.Date, d.Hours);

        var from = monday.AddDays(3);
        Assert.Equal(Calc.Calculate(20m, days, from, monday.AddDays(6)), PayStubFromSql(c, emp, from, monday.AddDays(6)));
    }

    [Fact]
    public void Upsert_updates_the_same_day_instead_of_adding_a_second_row()
    {
        using var c = db.Open();
        var emp = AddEmployee(c, $"{Guid.NewGuid():N}@example.com", "Test", 20m);
        var day = new DateOnly(2026, 3, 2);
        Upsert(c, emp, day, 6m);
        Upsert(c, emp, day, 7.5m);

        using var cmd = new SqlCommand("SELECT COUNT(*), MAX(HoursWorked) FROM dbo.TimesheetEntries WHERE EmployeeId = @e", c);
        cmd.Parameters.AddWithValue("@e", emp);
        using var r = cmd.ExecuteReader();
        r.Read();
        Assert.Equal(1, r.GetInt32(0));
        Assert.Equal(7.5m, r.GetDecimal(1));
    }

    [Theory]
    [InlineData(25.0, 50003)]
    [InlineData(-1.0, 50003)]
    public void Upsert_rejects_invalid_hours(double hours, int error)
    {
        using var c = db.Open();
        var emp = AddEmployee(c, $"{Guid.NewGuid():N}@example.com", "Test", 20m);
        var ex = Assert.Throws<SqlException>(() => Upsert(c, emp, new DateOnly(2026, 3, 3), (decimal)hours));
        Assert.Equal(error, ex.Number);
    }

    [Fact]
    public void Unknown_employee_and_backwards_period_raise_clear_errors()
    {
        using var c = db.Open();
        Assert.Equal(50002, Assert.Throws<SqlException>(() => Upsert(c, 999999, new DateOnly(2026, 3, 3), 8m)).Number);
        var emp = AddEmployee(c, $"{Guid.NewGuid():N}@example.com", "Test", 20m);
        Assert.Equal(50001, Assert.Throws<SqlException>(
            () => PayStubFromSql(c, emp, new DateOnly(2026, 3, 10), new DateOnly(2026, 3, 1))).Number);
    }

    [Fact]
    public void Duplicate_email_is_blocked_by_a_unique_constraint()
    {
        using var c = db.Open();
        var email = $"{Guid.NewGuid():N}@example.com";
        AddEmployee(c, email, "Test", 20m);
        Assert.Equal(2627, Assert.Throws<SqlException>(() => AddEmployee(c, email, "Test", 20m)).Number);
    }

    [Fact]
    public void Department_summary_adds_up_each_employees_pay()
    {
        using var c = db.Open();
        var dept = $"Dept-{Guid.NewGuid():N}"[..20];
        var monday = new DateOnly(2026, 4, 6);
        decimal expectedGross = 0;
        foreach (var (rate, h) in new[] { (22m, 9m), (30m, 7m) })
        {
            var emp = AddEmployee(c, $"{Guid.NewGuid():N}@example.com", dept, rate);
            var days = Enumerable.Range(0, 5).Select(i => new WorkedDay(monday.AddDays(i), h)).ToList();
            foreach (var d in days) Upsert(c, emp, d.Date, d.Hours);
            expectedGross += Calc.Calculate(rate, days, monday, monday.AddDays(6)).GrossPay;
        }

        using var cmd = new SqlCommand("dbo.usp_DepartmentPaySummary", c) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.AddWithValue("@PeriodStart", monday.ToDateTime(TimeOnly.MinValue));
        cmd.Parameters.AddWithValue("@PeriodEnd", monday.AddDays(6).ToDateTime(TimeOnly.MinValue));
        using var r = cmd.ExecuteReader();
        var found = false;
        while (r.Read())
        {
            if (r.GetString(0) != dept) continue;
            found = true;
            Assert.Equal(2, r.GetInt32(1));
            Assert.Equal(75m, r.GetDecimal(2));   // 40 + 35 regular hours
            Assert.Equal(5m, r.GetDecimal(3));    // 45 - 40 for the first employee
            Assert.Equal(expectedGross, r.GetDecimal(4));
        }
        Assert.True(found);
    }

    [Fact]
    public void Week_start_is_monday_regardless_of_datefirst()
    {
        using var c = db.Open();
        foreach (var datefirst in new[] { 1, 7 })
        {
            using var cmd = new SqlCommand($"SET DATEFIRST {datefirst}; SELECT dbo.fn_WeekStart('2026-01-11'), dbo.fn_WeekStart('2026-01-12')", c);
            using var r = cmd.ExecuteReader();
            r.Read();
            Assert.Equal(new DateTime(2026, 1, 5), r.GetDateTime(0));   // Sunday belongs to the week that started Monday the 5th
            Assert.Equal(new DateTime(2026, 1, 12), r.GetDateTime(1));
        }
    }
}
