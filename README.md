# Employee Timesheet & Payroll (ASP.NET Core + Angular)

A full-stack app for managing employees, recording timesheets, and calculating pay with weekly overtime and tax deductions. The back end is a REST API built with C#, ASP.NET Core, Entity Framework Core and SQLite, tested with xUnit and containerized with Docker. The front end is an Angular app (TypeScript, standalone components, signals, reactive forms) tested with Vitest. CI runs on GitHub Actions.

**Live API on Microsoft Azure App Service:** https://payroll-sneha-api.azurewebsites.net/swagger
**Live demo (Angular front end):** https://snehachowdary56.github.io/PayrollApi/

> The live demo runs in demo mode: there is no server on GitHub Pages, so made-up data is kept in your browser and pay is calculated with a TypeScript copy of the same rules as the C# API (tested against the same cases). Run the API locally to use the real back end.

![CI](https://github.com/Snehachowdary56/PayrollApi/actions/workflows/ci.yml/badge.svg)

## Features

- **Employees**: create, read, update and delete, with filtering by department and unique email validation
- **Timesheets**: log hours worked per day (one entry per employee per day, 0–24 hours)
- **Payroll**: calculate a pay stub for any pay period
  - Overtime is calculated **per week** (Monday–Sunday): hours above 40 are paid at 1.5×
  - A flat tax deduction is applied to gross pay
  - All rules are configurable in `appsettings.json`
- **Swagger UI** for exploring and testing the API in the browser

## SQL Server (T-SQL) version of the database

[`sql/`](sql/) holds a SQL Server schema and **T-SQL stored procedures** that apply the same pay rules as the C# `PayrollCalculator`:

| Object | What it does |
|---|---|
| `01_schema.sql` | `Employees` and `TimesheetEntries` tables with a unique email, hours between 0 and 24, one entry per employee per day, a cascade delete and an index on the work date |
| `dbo.fn_WeekStart` | Monday of a date's week, correct whatever the server's `DATEFIRST` setting is |
| `dbo.usp_CalculatePayStub` | Pay stub for one employee and period: weekly overtime (CTEs), rounding to cents, tax; clear `THROW` errors for a backwards period or unknown employee |
| `dbo.usp_DepartmentPaySummary` | Employees, regular and overtime hours, and gross pay per department |
| `dbo.usp_UpsertTimesheetEntry` | Adds or updates one day's hours inside a transaction, with input validation |

**Tests:** [`tests/PayrollApi.SqlServerTests`](tests/PayrollApi.SqlServerTests) runs in CI against a real **SQL Server 2022** container. It covers:
- pay stubs from the stored procedure match the C# calculator exactly, across 5 scenarios (overtime, weekend work, rounding, an empty period, a period starting mid-week);
- the upsert adds or updates correctly, and its validation errors work;
- the database blocks duplicate emails;
- department totals add up;
- the week starts on Monday whatever the `DATEFIRST` setting is.

Run locally with a SQL Server instance:

```bash
export PAYROLL_SQLSERVER="Server=localhost,1433;User Id=sa;Password=...;TrustServerCertificate=True"
dotnet test tests/PayrollApi.SqlServerTests
```

## Vue.js front end with Web Components

[`vue-demo/`](vue-demo/) is a second front end: a **Vue.js 3** page built from three framework-free **Web Components** (custom elements with Shadow DOM):

| Component | Role |
|---|---|
| `<employee-card>` | An employee's name, department and rate, set by attributes. It fires a `select` event that crosses the shadow boundary, and is keyboard accessible with `aria-pressed`. |
| `<pay-stub-card>` | A pay stub, set through a JavaScript property (`:stub.prop` in Vue) |
| `<hours-bar>` | One week's hours, with overtime shown in a different colour |

**How it works:**
- Vue is told these tags are custom elements (`isCustomElement`). Data goes in as attributes or properties, and events come back out.
- The components are reusable in any page or framework.
- The pay rules in `src/payroll.js` match the C# and T-SQL versions.

**Tests:** 11 Vitest tests cover the components, the pay rules and the Vue page. CI publishes the demo to GitHub Pages under `/vue/`.

![Vue.js with Web Components](docs/vue-web-components.png)

```bash
cd vue-demo && npm install && npm test && npm run dev
```

## Tech stack

| Area | Technology |
|---|---|
| Language / framework | C#, .NET 10, ASP.NET Core Web API |
| Data | Entity Framework Core, SQLite; SQL Server 2022 with T-SQL stored procedures |
| Testing | xUnit (unit + integration tests with `WebApplicationFactory`) |
| Front end | Angular 22, TypeScript, RxJS, reactive forms, Vitest; Vue.js 3 with Web Components |
| DevOps | Docker, GitHub Actions, GitHub Pages (demo) |

## Project structure

```
src/PayrollApi/
  Controllers/   Employees, Timesheets, Payroll endpoints
  Services/      PayrollCalculator: pure business logic, no database
  Models/        Employee, TimesheetEntry entities
  Data/          PayrollDbContext (EF Core)
  Dtos/          Request/response shapes with validation
tests/PayrollApi.Tests/
  PayrollCalculatorTests.cs   Unit tests for overtime, tax, rounding, validation
  EmployeesApiTests.cs        Integration tests that call the real API over HTTP
web/                          Angular front end
  src/app/core/               API service (HTTP and demo), models, TypeScript payroll calculator
  src/app/pages/              Employees, Timesheets and Pay stub pages
  proxy.conf.json             sends /api calls to the ASP.NET Core API during development
```

## Front end (Angular)

Three pages, reached from the top menu:

- **Employees:** list, filter by department, add, edit and delete, with form validation that matches the API (required names, valid email, hourly rate 0.01 to 1000). API errors such as a duplicate email are shown on the page.
- **Timesheets:** pick an employee, see their entries and total hours, log hours for a day (0 to 24) and delete entries. A second entry on the same day is refused.
- **Pay stub:** pick an employee and a period to see regular and overtime hours, gross pay, tax and net pay.

The pages talk to an abstract `PayrollApi` service. The normal build uses `HttpPayrollApi`, which calls the ASP.NET Core endpoints with Angular's `HttpClient`. The demo build swaps in `DemoPayrollApi`, an in-browser store with the same rules.

**24 Vitest tests** cover the TypeScript payroll rules (the same cases as the C# tests), the HTTP calls (URLs, methods, query parameters, request bodies), error messages, demo-store rules, and the three pages (filtering, validation, adding an employee, duplicate email, same-day entry, pay stub, backwards period).

### Run the full stack

```bash
# Terminal 1: the API on port 5000
dotnet run --project src/PayrollApi --urls http://localhost:5000

# Terminal 2: the Angular app on port 4200 (calls to /api go to the API through proxy.conf.json)
cd web
npm install
npx ng serve
```

Open http://localhost:4200. Front-end tests: `cd web && npx ng test --watch=false`

## Run it

Requires the [.NET 10 SDK](https://dotnet.microsoft.com/download).

```bash
dotnet run --project src/PayrollApi
```

Then open the URL it prints (e.g. `http://localhost:5000`). It redirects to Swagger.

### Run the tests

```bash
dotnet test
```

### Run with Docker

```bash
docker build -t payroll-api .
docker run -p 8080:8080 payroll-api
```

Open `http://localhost:8080/swagger`.

## Deploy to Azure App Service

The API runs on Azure App Service (Linux, free F1 plan, .NET 10). It was deployed with the Azure CLI:

```bash
az group create --name payroll-rg --location canadacentral
az appservice plan create --name payroll-plan --resource-group payroll-rg --sku F1 --is-linux --location belgiumcentral
az webapp create --name payroll-sneha-api --resource-group payroll-rg --plan payroll-plan --runtime "DOTNETCORE:10.0"
# SQLite file in /home, the writable, persistent folder on App Service
az webapp config appsettings set --name payroll-sneha-api --resource-group payroll-rg \
  --settings SCM_DO_BUILD_DURING_DEPLOYMENT=false "ConnectionStrings__Payroll=Data Source=/home/payroll.db"
az webapp config set --name payroll-sneha-api --resource-group payroll-rg --startup-file "dotnet PayrollApi.dll"

# Build locally, zip the published output and deploy it
dotnet publish src/PayrollApi -c Release -o publish
cd publish && zip -r ../payroll.zip . && cd ..
az webapp deploy --name payroll-sneha-api --resource-group payroll-rg --src-path payroll.zip --type zip
```

Lessons from the first deployment (full write-ups in [BUGS.md](BUGS.md)): `az webapp up` is retired, so the app is created step by step; the student subscription only allows certain regions (the plan is in Belgium Central); a zip made with Windows PowerShell's `Compress-Archive` was rejected, so the app is published locally and zipped with `tar`; and the app needed an explicit startup command before it would start.

## Endpoints

| Method | Route | Description |
|---|---|---|
| GET | `/api/employees?department=` | List employees |
| GET | `/api/employees/{id}` | Get one employee |
| POST | `/api/employees` | Create an employee |
| PUT | `/api/employees/{id}` | Update an employee |
| DELETE | `/api/employees/{id}` | Delete an employee and their timesheets |
| GET | `/api/employees/{id}/timesheets?from=&to=` | List timesheet entries |
| POST | `/api/employees/{id}/timesheets` | Log hours for a day |
| DELETE | `/api/employees/{id}/timesheets/{entryId}` | Delete an entry |
| GET | `/api/employees/{id}/payroll?from=&to=` | Calculate a pay stub |

### Example

```bash
# Create an employee
curl -X POST http://localhost:5000/api/employees -H "Content-Type: application/json" \
  -d '{"firstName":"Alex","lastName":"Lee","email":"alex@example.com","department":"Engineering","hourlyRate":20,"hireDate":"2026-01-05"}'

# Log 9 hours on a Monday
curl -X POST http://localhost:5000/api/employees/1/timesheets -H "Content-Type: application/json" \
  -d '{"workDate":"2026-11-02","hoursWorked":9}'

# Get the pay stub for that week
curl "http://localhost:5000/api/employees/1/payroll?from=2026-11-02&to=2026-11-08"
```

## Design decisions

- **Business logic is separated from the API.** `PayrollCalculator` has no database or HTTP dependencies, so the pay rules can be unit tested directly.
- **Overtime is weekly, not per period.** Two 35-hour weeks earn no overtime even though the total is 70 hours, which matches how most labour rules work.
- **Money uses `decimal`** and is rounded to cents (midpoint away from zero) to avoid floating-point errors.

## Ideas for next steps

- Switch from `EnsureCreated` to EF Core migrations
- Add authentication (e.g. JWT) with employee vs. manager roles
- Move the database from SQLite to Azure SQL
- Add province-specific overtime rules (e.g. Ontario's 44-hour threshold)
