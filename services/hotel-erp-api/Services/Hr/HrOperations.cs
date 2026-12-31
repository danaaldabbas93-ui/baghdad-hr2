using HotelErp.Api.Errors;
using HotelErp.Api.Services.Hotel;
using HotelErp.Shared.Contracts;

namespace HotelErp.Api.Services.Hr;

public interface IHrOperations
{
    Task<EmployeesResponse> ListEmployeesAsync(string? branch, string? status, CancellationToken ct);
    Task<EmployeeResponse> CreateEmployeeAsync(EmployeeRequest request, string actorName, string actorRole, CancellationToken ct);
    Task<EmployeeResponse> UpdateEmployeeAsync(string id, EmployeeRequest request, string actorName, string actorRole, CancellationToken ct);
    Task<EmployeeResponse> ResignEmployeeAsync(string id, ResignationRequest request, string actorName, string actorRole, CancellationToken ct);
    Task<EmployeeArchiveResponse> GetEmployeeArchiveAsync(string id, CancellationToken ct);
    Task<SscStatementResponse> GetSscStatementAsync(CancellationToken ct);
    Task<AttendanceListResponse> ListAttendanceAsync(string? employeeId, string? monthKey, CancellationToken ct);
    Task<AttendanceResponse> RecordAttendanceAsync(AttendanceRequest request, string actorName, string actorRole, CancellationToken ct);
    Task<LeavesResponse> ListLeavesAsync(string? employeeId, CancellationToken ct);
    Task<LeaveResponse> CreateLeaveAsync(LeaveRequestInput request, string actorName, string actorRole, CancellationToken ct);
    Task<LeaveResponse> DecideLeaveAsync(string id, LeaveDecisionRequest request, string actorName, string actorRole, CancellationToken ct);
    Task<LoansResponse> ListLoansAsync(string? employeeId, CancellationToken ct);
    Task<LoanResponse> CreateLoanAsync(LoanRequest request, string actorName, string actorRole, CancellationToken ct);
    Task<PayrollRunsResponse> ListPayrollRunsAsync(CancellationToken ct);
    Task<PayrollRunResponse> RunPayrollAsync(PayrollRunRequest request, string actorName, string actorRole, CancellationToken ct);
    Task<HrSettingsResponse> GetSettingsAsync(CancellationToken ct);
    Task<HrSettingsResponse> SaveSettingsAsync(HrSettingsDto settings, string actorName, string actorRole, CancellationToken ct);
    Task<WorkstationsResponse> ListWorkstationsAsync(CancellationToken ct);
    Task<WorkstationResponse> UpsertWorkstationAsync(WorkstationRequest request, string actorName, string actorRole, CancellationToken ct);
    Task DeleteWorkstationAsync(string id, string actorName, string actorRole, CancellationToken ct);
    Task<AuditLogsResponse> ListAuditLogsAsync(CancellationToken ct);
}

public sealed class HrOperations(IHotelDataStore store) : IHrOperations
{
    private const string SettingsId = "default";

    private static HrSettingsDto DefaultSettings => new(
        EmployeeSscRate: 0.075m,
        EmployerSscRate: 0.1425m,
        OvertimeMultiplier: 1.25m,
        DefaultDailyHours: 8m,
        MaxLoanInstallmentRatio: 0.40m,
        Branches: ["المقر الرئيسي - فندق الفنار بالاس", "الاستقبال والغرف", "المطاعم والفعاليات"]);

    public async Task<EmployeesResponse> ListEmployeesAsync(string? branch, string? status, CancellationToken ct)
    {
        var all = await store.ListAsync<EmployeeDto>("hr_employees", ct);
        var filtered = all
            .Where(e => string.IsNullOrWhiteSpace(branch) || string.Equals(e.Branch, branch, StringComparison.OrdinalIgnoreCase))
            .Where(e => string.IsNullOrWhiteSpace(status) || string.Equals(e.Status, status, StringComparison.OrdinalIgnoreCase))
            .OrderBy(e => e.Name)
            .ToArray();
        return new EmployeesResponse(filtered, filtered.Length);
    }

    public async Task<EmployeeResponse> CreateEmployeeAsync(
        EmployeeRequest request,
        string actorName,
        string actorRole,
        CancellationToken ct)
    {
        var id = string.IsNullOrWhiteSpace(request.Id) ? $"EMP-{Guid.NewGuid():N}"[..12].ToUpperInvariant() : request.Id.Trim();
        var employee = new EmployeeDto(
            id,
            request.Name.Trim(),
            request.Role.Trim(),
            request.Department.Trim(),
            string.IsNullOrWhiteSpace(request.Branch) ? "غير محدد" : request.Branch.Trim(),
            request.Manager?.Trim(),
            request.Shift,
            request.DailyWorkHours > 0 ? request.DailyWorkHours : 8m,
            request.ContractType,
            request.ContractMonths,
            request.ContractEndDate,
            request.HireDate,
            null,
            null,
            null,
            null,
            request.Status,
            request.Salary,
            request.Allowances,
            request.Insurance,
            request.SscStatus,
            request.SscNumber?.Trim(),
            request.SscRegistrationDate,
            request.NationalId?.Trim(),
            request.Iban?.Trim(),
            request.Phone?.Trim(),
            request.Address?.Trim(),
            request.OpeningLeaveBalance,
            request.Target,
            request.Achieved,
            request.Commission,
            4.50m,
            DateTimeOffset.UtcNow);

        await store.CreateAsync("hr_employees", id, employee, ct);
        await WriteAuditAsync(actorName, actorRole, "EMPLOYEE_CREATE", $"Created employee {employee.Id} ({employee.Name})", ct);
        return new EmployeeResponse(employee);
    }

    public async Task<EmployeeResponse> UpdateEmployeeAsync(
        string id,
        EmployeeRequest request,
        string actorName,
        string actorRole,
        CancellationToken ct)
    {
        var existing = await store.GetAsync<EmployeeDto>("hr_employees", id, ct)
            ?? throw ApiException.NotFound("Employee", id);

        var updated = existing with
        {
            Name = request.Name.Trim(),
            Role = request.Role.Trim(),
            Department = request.Department.Trim(),
            Branch = string.IsNullOrWhiteSpace(request.Branch) ? "غير محدد" : request.Branch.Trim(),
            Manager = request.Manager?.Trim(),
            Shift = request.Shift,
            DailyWorkHours = request.DailyWorkHours > 0 ? request.DailyWorkHours : existing.DailyWorkHours,
            ContractType = request.ContractType,
            ContractMonths = request.ContractMonths,
            ContractEndDate = request.ContractEndDate,
            HireDate = request.HireDate,
            Status = request.Status,
            Salary = request.Salary,
            Allowances = request.Allowances,
            Insurance = request.Insurance,
            SscStatus = request.SscStatus,
            SscNumber = request.SscNumber?.Trim(),
            SscRegistrationDate = request.SscRegistrationDate,
            NationalId = request.NationalId?.Trim(),
            Iban = request.Iban?.Trim(),
            Phone = request.Phone?.Trim(),
            Address = request.Address?.Trim(),
            OpeningLeaveBalance = request.OpeningLeaveBalance,
            Target = request.Target,
            Achieved = request.Achieved,
            Commission = request.Commission,
            UpdatedAt = DateTimeOffset.UtcNow
        };

        await store.UpdateAsync("hr_employees", id, updated, null, "status", ct);
        await WriteAuditAsync(actorName, actorRole, "EMPLOYEE_UPDATE", $"Updated employee {updated.Id} ({updated.Name})", ct);
        return new EmployeeResponse(updated);
    }

    public async Task<EmployeeResponse> ResignEmployeeAsync(
        string id,
        ResignationRequest request,
        string actorName,
        string actorRole,
        CancellationToken ct)
    {
        var existing = await store.GetAsync<EmployeeDto>("hr_employees", id, ct)
            ?? throw ApiException.NotFound("Employee", id);

        var isImmediate = request.ResignationType == "Immediate";
        var updated = existing with
        {
            ResignationType = request.ResignationType,
            ExitDate = isImmediate ? request.EffectiveDate : request.NoticeEndDate,
            NoticeEndDate = isImmediate ? null : request.NoticeEndDate,
            ExitReason = request.Reason.Trim(),
            Status = isImmediate ? "تسوية" : existing.Status,
            UpdatedAt = DateTimeOffset.UtcNow
        };

        await store.UpdateAsync("hr_employees", id, updated, null, "status", ct);
        var summary = isImmediate
            ? $"Immediate resignation for {existing.Id} ({existing.Name}), last day {request.EffectiveDate:yyyy-MM-dd}"
            : $"Notice-period resignation for {existing.Id} ({existing.Name}), active until {request.NoticeEndDate:yyyy-MM-dd}";
        await WriteAuditAsync(actorName, actorRole, "EMPLOYEE_RESIGNATION", summary, ct);
        return new EmployeeResponse(updated);
    }

    public async Task<EmployeeArchiveResponse> GetEmployeeArchiveAsync(string id, CancellationToken ct)
    {
        var employee = await store.GetAsync<EmployeeDto>("hr_employees", id, ct)
            ?? throw ApiException.NotFound("Employee", id);
        var leavesTask = store.ListAsync<LeaveDto>("hr_leaves", ct);
        var attendanceTask = store.ListAsync<AttendanceDto>("hr_attendance", ct);
        var loansTask = store.ListAsync<LoanDto>("hr_loans", ct);
        var runsTask = store.ListAsync<PayrollRunDto>("hr_payroll_runs", ct);
        await Task.WhenAll(leavesTask, attendanceTask, loansTask, runsTask);

        var leaves = (await leavesTask).Where(l => l.EmployeeId == id).ToArray();
        var attendance = (await attendanceTask).Where(a => a.EmployeeId == id).ToArray();
        var loans = (await loansTask).Where(l => l.EmployeeId == id).ToArray();
        var settlements = (await runsTask)
            .SelectMany(r => r.Items)
            .Where(item => item.EmployeeId == id)
            .ToArray();

        return new EmployeeArchiveResponse(employee, leaves, attendance, loans, settlements);
    }

    public async Task<SscStatementResponse> GetSscStatementAsync(CancellationToken ct)
    {
        var settings = await GetSettingsInternalAsync(ct);
        var employees = await store.ListAsync<EmployeeDto>("hr_employees", ct);
        var rows = employees
            .Where(e => !string.IsNullOrWhiteSpace(e.SscNumber) && e.SscRegistrationDate.HasValue)
            .OrderBy(e => e.Name)
            .Select(e => new SscStatementRowDto(
                e.Id,
                e.Name,
                e.Department,
                e.Branch,
                e.SscStatus,
                e.SscNumber,
                e.SscRegistrationDate,
                e.Salary,
                Math.Round(e.Salary * settings.EmployeeSscRate, 2),
                Math.Round(e.Salary * settings.EmployerSscRate, 2)))
            .ToArray();

        return new SscStatementResponse(
            rows,
            settings.EmployeeSscRate,
            settings.EmployerSscRate,
            rows.Sum(r => r.EmployeeShare),
            rows.Sum(r => r.EmployerShare));
    }

    public async Task<AttendanceListResponse> ListAttendanceAsync(string? employeeId, string? monthKey, CancellationToken ct)
    {
        var all = await store.ListAsync<AttendanceDto>("hr_attendance", ct);
        var filtered = all
            .Where(a => string.IsNullOrWhiteSpace(employeeId) || a.EmployeeId == employeeId)
            .Where(a => string.IsNullOrWhiteSpace(monthKey) || a.WorkDate.ToString("yyyy-MM") == monthKey)
            .OrderByDescending(a => a.WorkDate)
            .ToArray();
        return new AttendanceListResponse(filtered);
    }

    public async Task<AttendanceResponse> RecordAttendanceAsync(
        AttendanceRequest request,
        string actorName,
        string actorRole,
        CancellationToken ct)
    {
        _ = await store.GetAsync<EmployeeDto>("hr_employees", request.EmployeeId, ct)
            ?? throw ApiException.NotFound("Employee", request.EmployeeId);

        var record = new AttendanceDto(
            Guid.NewGuid().ToString("D"),
            request.EmployeeId,
            request.WorkDate,
            request.ShiftCode,
            request.ExpectedShift,
            request.CheckIn,
            request.CheckOut,
            request.Status,
            request.OvertimeHours,
            request.Deduction,
            request.ManualOverride,
            request.Reason,
            request.Source,
            request.DeviceSn);

        await store.CreateAsync("hr_attendance", record.Id, record, ct);
        if (record.ManualOverride)
        {
            await WriteAuditAsync(actorName, actorRole, "ATTENDANCE_OVERRIDE", $"Manual attendance override for {record.EmployeeId} on {record.WorkDate:yyyy-MM-dd}", ct);
        }
        return new AttendanceResponse(record);
    }

    public async Task<LeavesResponse> ListLeavesAsync(string? employeeId, CancellationToken ct)
    {
        var all = await store.ListAsync<LeaveDto>("hr_leaves", ct);
        var filtered = all
            .Where(l => string.IsNullOrWhiteSpace(employeeId) || l.EmployeeId == employeeId)
            .OrderByDescending(l => l.LeaveDate)
            .ToArray();
        return new LeavesResponse(filtered);
    }

    public async Task<LeaveResponse> CreateLeaveAsync(LeaveRequestInput request, string actorName, string actorRole, CancellationToken ct)
    {
        _ = await store.GetAsync<EmployeeDto>("hr_employees", request.EmployeeId, ct)
            ?? throw ApiException.NotFound("Employee", request.EmployeeId);

        var leave = new LeaveDto(
            Guid.NewGuid().ToString("D"),
            request.EmployeeId,
            request.LeaveType,
            request.LeaveDate,
            request.Days,
            request.Hours,
            request.Manager,
            request.Reason,
            "معلق");

        await store.CreateAsync("hr_leaves", leave.Id, leave, ct);
        await WriteAuditAsync(actorName, actorRole, "LEAVE_CREATE", $"Leave requested for {leave.EmployeeId} ({leave.LeaveType}, {leave.Days} days)", ct);
        return new LeaveResponse(leave);
    }

    public async Task<LeaveResponse> DecideLeaveAsync(string id, LeaveDecisionRequest request, string actorName, string actorRole, CancellationToken ct)
    {
        var existing = await store.GetAsync<LeaveDto>("hr_leaves", id, ct)
            ?? throw ApiException.NotFound("Leave", id);
        var updated = existing with { Status = request.Status };
        await store.UpdateAsync("hr_leaves", id, updated, null, "status", ct);
        await WriteAuditAsync(actorName, actorRole, "LEAVE_DECISION", $"Leave {id} for {existing.EmployeeId} set to {request.Status}", ct);
        return new LeaveResponse(updated);
    }

    public async Task<LoansResponse> ListLoansAsync(string? employeeId, CancellationToken ct)
    {
        var all = await store.ListAsync<LoanDto>("hr_loans", ct);
        var filtered = all.Where(l => string.IsNullOrWhiteSpace(employeeId) || l.EmployeeId == employeeId).ToArray();
        return new LoansResponse(filtered);
    }

    public async Task<LoanResponse> CreateLoanAsync(LoanRequest request, string actorName, string actorRole, CancellationToken ct)
    {
        var employee = await store.GetAsync<EmployeeDto>("hr_employees", request.EmployeeId, ct)
            ?? throw ApiException.NotFound("Employee", request.EmployeeId);
        var settings = await GetSettingsInternalAsync(ct);

        if (employee.Salary > 0 && request.Installment > employee.Salary * settings.MaxLoanInstallmentRatio)
        {
            throw ApiException.BadRequest(
                $"Loan installment exceeds maximum policy ratio ({settings.MaxLoanInstallmentRatio:P0}) of employee base salary.");
        }

        var loan = new LoanDto(
            Guid.NewGuid().ToString("D"),
            request.EmployeeId,
            request.LoanType,
            request.Total,
            request.Installment,
            request.Total,
            request.Note);

        await store.CreateAsync("hr_loans", loan.Id, loan, ct);
        await WriteAuditAsync(actorName, actorRole, "LOAN_CREATE", $"Loan created for {loan.EmployeeId}: {loan.Total} ({loan.Installment}/month)", ct);
        return new LoanResponse(loan);
    }

    public async Task<PayrollRunsResponse> ListPayrollRunsAsync(CancellationToken ct)
    {
        var runs = await store.ListAsync<PayrollRunDto>("hr_payroll_runs", ct);
        return new PayrollRunsResponse(runs.OrderByDescending(r => r.MonthKey).ToArray());
    }

    public async Task<PayrollRunResponse> RunPayrollAsync(
        PayrollRunRequest request,
        string actorName,
        string actorRole,
        CancellationToken ct)
    {
        var existing = await store.GetAsync<PayrollRunDto>("hr_payroll_runs", request.MonthKey, ct);
        if (existing is not null)
        {
            throw ApiException.Conflict($"Payroll run for '{request.MonthKey}' is already locked.");
        }

        var settings = await GetSettingsInternalAsync(ct);
        var employees = (await store.ListAsync<EmployeeDto>("hr_employees", ct))
            .Where(e => e.Status != "تسوية" && e.Status != "منتهي")
            .ToArray();
        var attendance = (await store.ListAsync<AttendanceDto>("hr_attendance", ct))
            .Where(a => a.WorkDate.ToString("yyyy-MM") == request.MonthKey)
            .ToArray();
        var loans = (await store.ListAsync<LoanDto>("hr_loans", ct))
            .Where(l => l.Remaining > 0)
            .ToArray();

        var lines = new List<PayrollLineDto>(employees.Length);
        foreach (var emp in employees)
        {
            var dailyHours = emp.DailyWorkHours > 0 ? emp.DailyWorkHours : settings.DefaultDailyHours;
            var hourlyRate = dailyHours > 0 ? emp.Salary / (30m * dailyHours) : 0m;
            var empAttendance = attendance.Where(a => a.EmployeeId == emp.Id).ToArray();
            var overtimeHours = empAttendance.Sum(a => a.OvertimeHours);
            var overtimePay = Math.Round(overtimeHours * hourlyRate * settings.OvertimeMultiplier, 2);
            var attendanceDeduction = Math.Round(empAttendance.Sum(a => a.Deduction), 2);
            var enrolledSsc = !string.IsNullOrWhiteSpace(emp.SscNumber) && emp.SscRegistrationDate.HasValue;
            var sscEmployee = enrolledSsc ? Math.Round(emp.Salary * settings.EmployeeSscRate, 2) : 0m;
            var sscEmployer = enrolledSsc ? Math.Round(emp.Salary * settings.EmployerSscRate, 2) : 0m;
            var loanDeduction = Math.Round(loans.Where(l => l.EmployeeId == emp.Id).Sum(l => Math.Min(l.Installment, l.Remaining)), 2);
            var gross = emp.Salary + emp.Allowances + emp.Commission + overtimePay;
            var net = Math.Max(0m, Math.Round(gross - sscEmployee - attendanceDeduction - loanDeduction, 2));

            lines.Add(new PayrollLineDto(
                emp.Id,
                emp.Name,
                emp.Branch,
                emp.Salary,
                emp.Allowances,
                emp.Commission,
                overtimeHours,
                overtimePay,
                sscEmployee,
                sscEmployer,
                attendanceDeduction,
                loanDeduction,
                net));
        }

        var run = new PayrollRunDto(
            request.MonthKey,
            DateTimeOffset.UtcNow,
            actorName,
            lines.Sum(l => l.BaseSalary + l.Allowances + l.Commission + l.OvertimePay),
            lines.Sum(l => l.OvertimePay),
            lines.Sum(l => l.SscEmployeeDeduction),
            lines.Sum(l => l.SscEmployerContribution),
            lines.Sum(l => l.LoanDeduction),
            lines.Sum(l => l.AttendanceDeduction),
            lines.Sum(l => l.NetSalary),
            lines);

        await store.CreateAsync("hr_payroll_runs", run.MonthKey, run, ct);

        // Decrement remaining balances for active loans included in this payroll run.
        foreach (var loan in loans)
        {
            var deducted = Math.Min(loan.Installment, loan.Remaining);
            var updatedLoan = loan with { Remaining = Math.Round(loan.Remaining - deducted, 2) };
            await store.UpdateAsync("hr_loans", loan.Id, updatedLoan, null, "id", ct);
        }

        await WriteAuditAsync(actorName, actorRole, "PAYROLL_RUN", $"Locked payroll run {run.MonthKey} (Net: {run.TotalNet:0.00})", ct);
        return new PayrollRunResponse(run);
    }

    public async Task<HrSettingsResponse> GetSettingsAsync(CancellationToken ct) =>
        new(await GetSettingsInternalAsync(ct));

    public async Task<HrSettingsResponse> SaveSettingsAsync(HrSettingsDto settings, string actorName, string actorRole, CancellationToken ct)
    {
        var existing = await store.GetAsync<HrSettingsDto>("hr_settings", SettingsId, ct);
        if (existing is null)
        {
            await store.CreateAsync("hr_settings", SettingsId, settings, ct);
        }
        else
        {
            await store.UpdateAsync("hr_settings", SettingsId, settings, null, "defaultDailyHours", ct);
        }

        await WriteAuditAsync(actorName, actorRole, "HR_SETTINGS_UPDATE", "Updated HR, SSC, overtime, and loan policy settings", ct);
        return new HrSettingsResponse(settings);
    }

    public async Task<WorkstationsResponse> ListWorkstationsAsync(CancellationToken ct)
    {
        var list = await store.ListAsync<WorkstationDto>("hr_workstations", ct);
        return new WorkstationsResponse(list.OrderBy(w => w.Id).ToArray());
    }

    public async Task<WorkstationResponse> UpsertWorkstationAsync(WorkstationRequest request, string actorName, string actorRole, CancellationToken ct)
    {
        var ws = new WorkstationDto(request.Id.Trim(), request.Ip.Trim(), request.Department.Trim(), request.Active);
        var existing = await store.GetAsync<WorkstationDto>("hr_workstations", ws.Id, ct);
        if (existing is null)
        {
            await store.CreateAsync("hr_workstations", ws.Id, ws, ct);
        }
        else
        {
            await store.UpdateAsync("hr_workstations", ws.Id, ws, null, "id", ct);
        }

        await WriteAuditAsync(actorName, actorRole, "WORKSTATION_SAVE", $"Saved workstation {ws.Id} ({ws.Ip})", ct);
        return new WorkstationResponse(ws);
    }

    public async Task DeleteWorkstationAsync(string id, string actorName, string actorRole, CancellationToken ct)
    {
        var existing = await store.GetAsync<WorkstationDto>("hr_workstations", id, ct)
            ?? throw ApiException.NotFound("Workstation", id);
        var deactivated = existing with { Active = false };
        await store.UpdateAsync("hr_workstations", id, deactivated, null, "id", ct);
        await WriteAuditAsync(actorName, actorRole, "WORKSTATION_DEACTIVATE", $"Deactivated workstation {id}", ct);
    }

    public async Task<AuditLogsResponse> ListAuditLogsAsync(CancellationToken ct)
    {
        var logs = await store.ListAsync<AuditLogDto>("hr_audit", ct);
        return new AuditLogsResponse(logs.OrderByDescending(l => l.LoggedAt).Take(200).ToArray());
    }

    private async Task<HrSettingsDto> GetSettingsInternalAsync(CancellationToken ct) =>
        await store.GetAsync<HrSettingsDto>("hr_settings", SettingsId, ct) ?? DefaultSettings;

    private Task WriteAuditAsync(string userName, string roleLabel, string action, string summary, CancellationToken ct)
    {
        var entry = new AuditLogDto(
            Guid.NewGuid().ToString("D"),
            DateTimeOffset.UtcNow,
            string.IsNullOrWhiteSpace(userName) ? "System" : userName,
            roleLabel,
            null,
            action,
            summary);
        return store.CreateAsync("hr_audit", entry.Id, entry, ct);
    }
}
