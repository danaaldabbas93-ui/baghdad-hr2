using System.Collections.Concurrent;
using System.Text.Json;
using HotelErp.Api.Errors;
using HotelErp.Api.Services.Hotel;
using HotelErp.Api.Services.Hr;
using HotelErp.Shared.Contracts;
using HotelErp.Shared.Validators;
using Xunit;

namespace HotelErp.Api.Tests;

public sealed class HrOperationsTests
{
    [Fact]
    public void EmployeeValidator_RejectsUnpairedSscData()
    {
        var validator = new EmployeeRequestValidator();
        var missingDate = validator.Validate(new EmployeeRequest
        {
            Name = "Sami Al-Jubouri",
            Role = "Receptionist",
            Department = "Front Desk",
            Salary = 600m,
            SscNumber = "SSC-10023"
        });
        Assert.False(missingDate.IsValid);

        var missingNumber = validator.Validate(new EmployeeRequest
        {
            Name = "Sami Al-Jubouri",
            Role = "Receptionist",
            Department = "Front Desk",
            Salary = 600m,
            SscRegistrationDate = new DateOnly(2026, 1, 10)
        });
        Assert.False(missingNumber.IsValid);
    }

    [Fact]
    public void EmployeeValidator_RejectsSscDateBeforeHireDate()
    {
        var validator = new EmployeeRequestValidator();
        var result = validator.Validate(new EmployeeRequest
        {
            Name = "Nadia Karim",
            Role = "Housekeeper",
            Department = "Housekeeping",
            Salary = 450m,
            HireDate = new DateOnly(2026, 3, 1),
            SscNumber = "SSC-20099",
            SscRegistrationDate = new DateOnly(2026, 2, 15)
        });
        Assert.False(result.IsValid);
    }

    [Fact]
    public async Task ResignEmployee_ImmediateVsNoticePeriod_AndAuditLog()
    {
        var store = new InMemoryStore();
        var hr = new HrOperations(store);

        var emp1 = (await hr.CreateEmployeeAsync(new EmployeeRequest
        {
            Name = "Ali Mansour",
            Role = "Bellman",
            Department = "Front Desk",
            Branch = "Al-Fanar Main",
            Salary = 500m,
            HireDate = new DateOnly(2025, 1, 1)
        }, "HR Manager", "hr_manager", CancellationToken.None)).Employee;

        var emp2 = (await hr.CreateEmployeeAsync(new EmployeeRequest
        {
            Name = "Sara Hadi",
            Role = "Chef",
            Department = "F&B",
            Branch = "Al-Fanar Main",
            Salary = 900m,
            HireDate = new DateOnly(2025, 2, 1)
        }, "HR Manager", "hr_manager", CancellationToken.None)).Employee;

        var immediate = (await hr.ResignEmployeeAsync(emp1.Id, new ResignationRequest
        {
            ResignationType = "Immediate",
            EffectiveDate = new DateOnly(2026, 12, 20),
            Reason = "Personal"
        }, "HR Manager", "hr_manager", CancellationToken.None)).Employee;
        Assert.Equal("تسوية", immediate.Status);
        Assert.Equal(new DateOnly(2026, 12, 20), immediate.ExitDate);

        var notice = (await hr.ResignEmployeeAsync(emp2.Id, new ResignationRequest
        {
            ResignationType = "NoticePeriod",
            EffectiveDate = new DateOnly(2026, 12, 1),
            NoticeEndDate = new DateOnly(2026, 12, 31),
            Reason = "Relocation"
        }, "HR Manager", "hr_manager", CancellationToken.None)).Employee;
        Assert.Equal("نشط", notice.Status);
        Assert.Equal(new DateOnly(2026, 12, 31), notice.NoticeEndDate);

        var logs = await hr.ListAuditLogsAsync(CancellationToken.None);
        Assert.Contains(logs.Entries, e => e.Action == "EMPLOYEE_RESIGNATION" && e.Summary.Contains(emp1.Id));
        Assert.Contains(logs.Entries, e => e.Action == "EMPLOYEE_RESIGNATION" && e.Summary.Contains(emp2.Id));
    }

    [Fact]
    public async Task RunPayroll_CalculatesSscOvertimeAndLoanDeduction_AndLocksMonth()
    {
        var store = new InMemoryStore();
        var hr = new HrOperations(store);

        var emp = (await hr.CreateEmployeeAsync(new EmployeeRequest
        {
            Name = "Omar Tariq",
            Role = "Supervisor",
            Department = "Rooms",
            Branch = "Al-Fanar Main",
            DailyWorkHours = 8m,
            Salary = 1200m,
            Allowances = 100m,
            HireDate = new DateOnly(2025, 1, 1),
            SscNumber = "SSC-9001",
            SscRegistrationDate = new DateOnly(2025, 1, 1),
            SscStatus = "مسجل"
        }, "Admin", "Admin", CancellationToken.None)).Employee;

        await hr.RecordAttendanceAsync(new AttendanceRequest
        {
            EmployeeId = emp.Id,
            WorkDate = new DateOnly(2026, 12, 10),
            Status = "حاضر",
            OvertimeHours = 8m,
            Deduction = 20m
        }, "Admin", "Admin", CancellationToken.None);

        await hr.CreateLoanAsync(new LoanRequest
        {
            EmployeeId = emp.Id,
            LoanType = "سلفة راتب",
            Total = 400m,
            Installment = 100m
        }, "Accountant", "accountant", CancellationToken.None);

        var run = (await hr.RunPayrollAsync(new PayrollRunRequest { MonthKey = "2026-12" }, "Accountant", "accountant", CancellationToken.None)).Run;
        var line = Assert.Single(run.Items);
        Assert.Equal(90m, line.SscEmployeeDeduction); // 1200 * 7.5%
        Assert.Equal(100m, line.LoanDeduction);
        Assert.Equal(20m, line.AttendanceDeduction);
        Assert.True(line.OvertimePay > 0m);

        var loansAfter = await hr.ListLoansAsync(emp.Id, CancellationToken.None);
        Assert.Equal(300m, Assert.Single(loansAfter.Loans).Remaining);

        await Assert.ThrowsAsync<ApiException>(() =>
            hr.RunPayrollAsync(new PayrollRunRequest { MonthKey = "2026-12" }, "Accountant", "accountant", CancellationToken.None));
    }

    private sealed class InMemoryStore : IHotelDataStore
    {
        private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
        private readonly ConcurrentDictionary<(string EntityType, string Id), string> _data = new();

        public Task<T?> GetAsync<T>(string entityType, string id, CancellationToken cancellationToken)
        {
            if (_data.TryGetValue((entityType, id), out var json))
            {
                return Task.FromResult(JsonSerializer.Deserialize<T>(json, JsonOptions));
            }
            return Task.FromResult<T?>(default);
        }

        public Task<IReadOnlyList<T>> ListAsync<T>(string entityType, CancellationToken cancellationToken)
        {
            var list = _data
                .Where(kv => kv.Key.EntityType == entityType)
                .Select(kv => JsonSerializer.Deserialize<T>(kv.Value, JsonOptions)!)
                .ToArray();
            return Task.FromResult<IReadOnlyList<T>>(list);
        }

        public Task CreateAsync<T>(string entityType, string id, T value, CancellationToken cancellationToken)
        {
            _data[(entityType, id)] = JsonSerializer.Serialize(value, JsonOptions);
            return Task.CompletedTask;
        }

        public Task<bool> UpdateAsync<T>(string entityType, string id, T value, string? expectedStatus, string expectedStatusField, CancellationToken cancellationToken)
        {
            if (!_data.ContainsKey((entityType, id))) return Task.FromResult(false);
            _data[(entityType, id)] = JsonSerializer.Serialize(value, JsonOptions);
            return Task.CompletedTask.ContinueWith(_ => true, cancellationToken);
        }

        public Task<bool> ExistsByFieldAsync(string entityType, string jsonField, string value, CancellationToken cancellationToken) =>
            Task.FromResult(false);

        public Task<TResult> ExecuteTransactionAsync<TResult>(Func<IHotelDataSession, CancellationToken, Task<TResult>> operation, CancellationToken cancellationToken) =>
            operation(this, cancellationToken);

        public Task<bool> HealthCheckAsync(CancellationToken cancellationToken) => Task.FromResult(true);
    }
}
