using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;

namespace PayrollApi.SqlServerTests;

/// <summary>
/// Creates a fresh PayrollTest database on a real SQL Server (in CI: a SQL Server 2022 container),
/// then runs sql/01_schema.sql and sql/02_procedures.sql.
/// Connection string comes from the PAYROLL_SQLSERVER environment variable.
/// </summary>
public sealed class SqlServerFixture : IDisposable
{
    public string ConnectionString { get; }

    public SqlServerFixture()
    {
        var master = Environment.GetEnvironmentVariable("PAYROLL_SQLSERVER")
            ?? throw new InvalidOperationException(
                "Set PAYROLL_SQLSERVER, e.g. Server=localhost,1433;User Id=sa;Password=...;TrustServerCertificate=True");

        using (var conn = OpenWithRetry(master))
        {
            Exec(conn, "IF DB_ID('PayrollTest') IS NOT NULL BEGIN ALTER DATABASE PayrollTest SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE PayrollTest; END");
            Exec(conn, "CREATE DATABASE PayrollTest");
        }

        ConnectionString = new SqlConnectionStringBuilder(master) { InitialCatalog = "PayrollTest" }.ConnectionString;
        var sqlDir = FindSqlDir();
        using var db = Open();
        foreach (var file in new[] { "01_schema.sql", "02_procedures.sql" })
            foreach (var batch in SplitBatches(File.ReadAllText(Path.Combine(sqlDir, file))))
                Exec(db, batch);
    }

    /// <summary>SQL Server takes a few seconds to accept logins after the container starts.</summary>
    private static SqlConnection OpenWithRetry(string cs)
    {
        for (int attempt = 1; ; attempt++)
        {
            var c = new SqlConnection(cs);
            try { c.Open(); return c; }
            catch (SqlException) when (attempt < 30) { c.Dispose(); Thread.Sleep(2000); }
        }
    }

    public SqlConnection Open()
    {
        var c = new SqlConnection(ConnectionString);
        c.Open();
        return c;
    }

    public static void Exec(SqlConnection conn, string sql)
    {
        using var cmd = new SqlCommand(sql, conn);
        cmd.ExecuteNonQuery();
    }

    /// <summary>Split a script on lines that contain only GO, like sqlcmd does.</summary>
    public static IEnumerable<string> SplitBatches(string script) =>
        Regex.Split(script, @"^\s*GO\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase)
             .Where(b => !string.IsNullOrWhiteSpace(b));

    private static string FindSqlDir()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !Directory.Exists(Path.Combine(dir.FullName, "sql")))
            dir = dir.Parent;
        return Path.Combine(dir?.FullName ?? throw new DirectoryNotFoundException("sql folder not found"), "sql");
    }

    public void Dispose() { }
}

[CollectionDefinition("sqlserver")]
public class SqlServerCollection : ICollectionFixture<SqlServerFixture> { }
