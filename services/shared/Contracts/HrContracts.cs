namespace HotelErp.Shared.Contracts;

public sealed record EmployeeRequest
{
    public string? Id { get; init; }
    public string Name { get; init; } = "";
    public string Role { get; init; } = "";
    public string Department { get; init; } = "";
    public string Branch { get; init; } = "غير محدد";
    public string? Manager { get; init; }
    public string Shift { get; init; } = "A1";
    public decimal DailyWorkHours { get; init; } = 8m;
    public string ContractType { get; init; } = "عقد دائم";
    public int? ContractMonths { get; init; }
    public DateOnly? ContractEndDate { get; init; }
    public DateOnly? HireDate { get; init; }
    public string Status { get; init; } = "نشط";
    public decimal Salary { get; init; }
    public decimal Allowances { get; init; }
    public string Insurance { get; init; } = "NONE";
    public string SscStatus { get; init; } = "قيد التسجيل";
    public string? SscNumber { get; init; }
    public DateOnly? SscRegistrationDate { get; init; }
    public string? NationalId { get; init; }
    public string? Iban { get; init; }
    public string? Phone { get; init; }
    public string? Address { get; init; }
    public decimal OpeningLeaveBalance { get; init; }
    public decimal Target { get; init; }
    public decimal Achieved { get; init; }
    public decimal Commission { get; init; }
}

public sealed record EmployeeDto(
    string Id,
    string Name,
    string Role,
    string Department,
    string Branch,
    string? Manager,
    string Shift,
    decimal DailyWorkHours,
    string ContractType,
    int? ContractMonths,
    DateOnly? ContractEndDate,
    DateOnly? HireDate,
    DateOnly? ExitDate,
    string? ExitReason,
    string? ResignationType,
    DateOnly? NoticeEndDate,
    string Status,
    decimal Salary,
    decimal Allowances,
    string Insurance,
    string SscStatus,
    string? SscNumber,
    DateOnly? SscRegistrationDate,
    string? NationalId,
    string? Iban,
    string? Phone,
    string? Address,
    decimal OpeningLeaveBalance,
    decimal Target,
    decimal Achieved,
    decimal Commission,
    decimal Rating,
    DateTimeOffset UpdatedAt);

public sealed record EmployeesResponse(IReadOnlyList<EmployeeDto> Employees, int Total);
public sealed record EmployeeResponse(EmployeeDto Employee);

public sealed record ResignationRequest
{
    public string ResignationType { get; init; } = "Immediate"; // Immediate | NoticePeriod
    public DateOnly EffectiveDate { get; init; }
    public DateOnly? NoticeEndDate { get; init; }
    public string Reason { get; init; } = "";
}

public sealed record SscStatementRowDto(
    string EmployeeId,
    string EmployeeName,
    string Department,
    string Branch,
    string SscStatus,
    string? SscNumber,
    DateOnly? SscRegistrationDate,
    decimal BaseSalary,
    decimal EmployeeShare,
    decimal EmployerShare);

public sealed record SscStatementResponse(
    IReadOnlyList<SscStatementRowDto> Rows,
    decimal EmployeeRate,
    decimal EmployerRate,
    decimal TotalEmployeeShare,
    decimal TotalEmployerShare);

public sealed record AttendanceRequest
{
    public string EmployeeId { get; init; } = "";
    public DateOnly WorkDate { get; init; }
    public string? ShiftCode { get; init; }
    public string? ExpectedShift { get; init; }
    public string? CheckIn { get; init; }
    public string? CheckOut { get; init; }
    public string Status { get; init; } = "حاضر";
    public decimal OvertimeHours { get; init; }
    public decimal Deduction { get; init; }
    public bool ManualOverride { get; init; }
    public string? Reason { get; init; }
    public string Source { get; init; } = "ZKTeco";
    public string? DeviceSn { get; init; }
}

public sealed record AttendanceDto(
    string Id,
    string EmployeeId,
    DateOnly WorkDate,
    string? ShiftCode,
    string? ExpectedShift,
    string? CheckIn,
    string? CheckOut,
    string Status,
    decimal OvertimeHours,
    decimal Deduction,
    bool ManualOverride,
    string? Reason,
    string Source,
    string? DeviceSn);

public sealed record AttendanceListResponse(IReadOnlyList<AttendanceDto> Records);
public sealed record AttendanceResponse(AttendanceDto Record);

public sealed record LeaveRequestInput
{
    public string EmployeeId { get; init; } = "";
    public string LeaveType { get; init; } = "سنوية";
    public DateOnly LeaveDate { get; init; }
    public decimal Days { get; init; }
    public decimal Hours { get; init; }
    public string? Manager { get; init; }
    public string? Reason { get; init; }
}

public sealed record LeaveDecisionRequest
{
    public string Status { get; init; } = "موافق"; // موافق | مرفوض
    public string? Note { get; init; }
}

public sealed record LeaveDto(
    string Id,
    string EmployeeId,
    string LeaveType,
    DateOnly LeaveDate,
    decimal Days,
    decimal Hours,
    string? Manager,
    string? Reason,
    string Status);

public sealed record LeavesResponse(IReadOnlyList<LeaveDto> Leaves);
public sealed record LeaveResponse(LeaveDto Leave);

public sealed record LoanRequest
{
    public string EmployeeId { get; init; } = "";
    public string LoanType { get; init; } = "سلفة راتب";
    public decimal Total { get; init; }
    public decimal Installment { get; init; }
    public string? Note { get; init; }
}

public sealed record LoanDto(
    string Id,
    string EmployeeId,
    string LoanType,
    decimal Total,
    decimal Installment,
    decimal Remaining,
    string? Note);

public sealed record LoansResponse(IReadOnlyList<LoanDto> Loans);
public sealed record LoanResponse(LoanDto Loan);

public sealed record PayrollRunRequest
{
    public string MonthKey { get; init; } = ""; // yyyy-MM
}

public sealed record PayrollLineDto(
    string EmployeeId,
    string EmployeeName,
    string Branch,
    decimal BaseSalary,
    decimal Allowances,
    decimal Commission,
    decimal OvertimeHours,
    decimal OvertimePay,
    decimal SscEmployeeDeduction,
    decimal SscEmployerContribution,
    decimal AttendanceDeduction,
    decimal LoanDeduction,
    decimal NetSalary);

public sealed record PayrollRunDto(
    string MonthKey,
    DateTimeOffset LockedAt,
    string LockedBy,
    decimal TotalGross,
    decimal TotalOvertime,
    decimal TotalSscEmployee,
    decimal TotalSscEmployer,
    decimal TotalLoanDeductions,
    decimal TotalAttendanceDeductions,
    decimal TotalNet,
    IReadOnlyList<PayrollLineDto> Items);

public sealed record PayrollRunsResponse(IReadOnlyList<PayrollRunDto> Runs);
public sealed record PayrollRunResponse(PayrollRunDto Run);

public sealed record EmployeeArchiveResponse(
    EmployeeDto Employee,
    IReadOnlyList<LeaveDto> Leaves,
    IReadOnlyList<AttendanceDto> Attendance,
    IReadOnlyList<LoanDto> Loans,
    IReadOnlyList<PayrollLineDto> Settlements);

public sealed record HrSettingsDto(
    decimal EmployeeSscRate,
    decimal EmployerSscRate,
    decimal OvertimeMultiplier,
    decimal DefaultDailyHours,
    decimal MaxLoanInstallmentRatio,
    IReadOnlyList<string> Branches);

public sealed record HrSettingsResponse(HrSettingsDto Settings);

public sealed record WorkstationRequest
{
    public string Id { get; init; } = "";
    public string Ip { get; init; } = "";
    public string Department { get; init; } = "";
    public bool Active { get; init; } = true;
}

public sealed record WorkstationDto(string Id, string Ip, string Department, bool Active);
public sealed record WorkstationsResponse(IReadOnlyList<WorkstationDto> Workstations);
public sealed record WorkstationResponse(WorkstationDto Workstation);

public sealed record AuditLogDto(
    string Id,
    DateTimeOffset LoggedAt,
    string UserName,
    string RoleLabel,
    string? WorkstationId,
    string Action,
    string Summary);

public sealed record AuditLogsResponse(IReadOnlyList<AuditLogDto> Entries);
