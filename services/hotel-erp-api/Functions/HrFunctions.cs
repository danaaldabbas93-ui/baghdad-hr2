using System.Security.Claims;
using FluentValidation;
using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hr;
using HotelErp.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class HrFunctions(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment,
    IHrOperations hrOperations,
    IValidator<EmployeeRequest> employeeValidator,
    IValidator<ResignationRequest> resignationValidator,
    IValidator<AttendanceRequest> attendanceValidator,
    IValidator<LeaveRequestInput> leaveValidator,
    IValidator<LoanRequest> loanValidator,
    IValidator<PayrollRunRequest> payrollValidator,
    IValidator<WorkstationRequest> workstationValidator) : FunctionBase(logger, authenticationService, environment)
{
    private static readonly string[] ReadRoles =
        [HotelRoles.Admin, HotelRoles.GeneralManager, HotelRoles.HrManager, HotelRoles.HrSpecialist, HotelRoles.Accountant, HotelRoles.Executive, HotelRoles.ItAdmin];
    private static readonly string[] WriteHrRoles =
        [HotelRoles.Admin, HotelRoles.GeneralManager, HotelRoles.HrManager, HotelRoles.HrSpecialist];
    private static readonly string[] PayrollRoles =
        [HotelRoles.Admin, HotelRoles.GeneralManager, HotelRoles.HrManager, HotelRoles.Accountant, HotelRoles.Finance];
    private static readonly string[] ApproveRoles =
        [HotelRoles.Admin, HotelRoles.GeneralManager, HotelRoles.HrManager, HotelRoles.Executive];
    private static readonly string[] AdminWsRoles =
        [HotelRoles.Admin, HotelRoles.HrManager, HotelRoles.ItAdmin];

    [Function("ListEmployees")]
    public Task<IResult> ListEmployees(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "hr/employees")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(request, ct, ReadRoles);
            return Results.Ok(await hrOperations.ListEmployeesAsync(request.Query["branch"], request.Query["status"], ct));
        });

    [Function("CreateEmployee")]
    public Task<IResult> CreateEmployee(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "hr/employees")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            var user = await RequireRolesAsync(request, ct, WriteHrRoles);
            var body = await ReadJsonBodyAsync<EmployeeRequest>(request, ct);
            await ValidateAsync(body, employeeValidator, ct);
            var res = await hrOperations.CreateEmployeeAsync(body, ActorName(user), ActorRole(user), ct);
            return Results.Json(res, statusCode: StatusCodes.Status201Created);
        });

    [Function("UpdateEmployee")]
    public Task<IResult> UpdateEmployee(
        [HttpTrigger(AuthorizationLevel.Anonymous, "put", Route = "hr/employees/{id}")] HttpRequest request,
        string id,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            var user = await RequireRolesAsync(request, ct, WriteHrRoles);
            var body = await ReadJsonBodyAsync<EmployeeRequest>(request, ct);
            await ValidateAsync(body, employeeValidator, ct);
            return Results.Ok(await hrOperations.UpdateEmployeeAsync(id, body, ActorName(user), ActorRole(user), ct));
        });

    [Function("ResignEmployee")]
    public Task<IResult> ResignEmployee(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "hr/employees/{id}/resign")] HttpRequest request,
        string id,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            var user = await RequireRolesAsync(request, ct, HotelRoles.Admin, HotelRoles.GeneralManager, HotelRoles.HrManager);
            var body = await ReadJsonBodyAsync<ResignationRequest>(request, ct);
            await ValidateAsync(body, resignationValidator, ct);
            return Results.Ok(await hrOperations.ResignEmployeeAsync(id, body, ActorName(user), ActorRole(user), ct));
        });

    [Function("GetEmployeeArchive")]
    public Task<IResult> GetEmployeeArchive(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "hr/employees/{id}/archive")] HttpRequest request,
        string id,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(request, ct, ReadRoles);
            return Results.Ok(await hrOperations.GetEmployeeArchiveAsync(id, ct));
        });

    [Function("GetSscStatement")]
    public Task<IResult> GetSscStatement(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "hr/ssc-statement")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(request, ct, PayrollRoles);
            return Results.Ok(await hrOperations.GetSscStatementAsync(ct));
        });

    [Function("ListAttendance")]
    public Task<IResult> ListAttendance(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "hr/attendance")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(request, ct, ReadRoles);
            return Results.Ok(await hrOperations.ListAttendanceAsync(request.Query["employeeId"], request.Query["month"], ct));
        });

    [Function("RecordAttendance")]
    public Task<IResult> RecordAttendance(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "hr/attendance")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            var user = await RequireRolesAsync(request, ct, WriteHrRoles);
            var body = await ReadJsonBodyAsync<AttendanceRequest>(request, ct);
            await ValidateAsync(body, attendanceValidator, ct);
            var res = await hrOperations.RecordAttendanceAsync(body, ActorName(user), ActorRole(user), ct);
            return Results.Json(res, statusCode: StatusCodes.Status201Created);
        });

    [Function("ListLeaves")]
    public Task<IResult> ListLeaves(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "hr/leaves")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(request, ct, ReadRoles);
            return Results.Ok(await hrOperations.ListLeavesAsync(request.Query["employeeId"], ct));
        });

    [Function("CreateLeave")]
    public Task<IResult> CreateLeave(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "hr/leaves")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            var user = await RequireRolesAsync(request, ct, WriteHrRoles);
            var body = await ReadJsonBodyAsync<LeaveRequestInput>(request, ct);
            await ValidateAsync(body, leaveValidator, ct);
            var res = await hrOperations.CreateLeaveAsync(body, ActorName(user), ActorRole(user), ct);
            return Results.Json(res, statusCode: StatusCodes.Status201Created);
        });

    [Function("DecideLeave")]
    public Task<IResult> DecideLeave(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "hr/leaves/{id}/decision")] HttpRequest request,
        string id,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            var user = await RequireRolesAsync(request, ct, ApproveRoles);
            var body = await ReadJsonBodyAsync<LeaveDecisionRequest>(request, ct);
            return Results.Ok(await hrOperations.DecideLeaveAsync(id, body, ActorName(user), ActorRole(user), ct));
        });

    [Function("ListLoans")]
    public Task<IResult> ListLoans(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "hr/loans")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(request, ct, PayrollRoles);
            return Results.Ok(await hrOperations.ListLoansAsync(request.Query["employeeId"], ct));
        });

    [Function("CreateLoan")]
    public Task<IResult> CreateLoan(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "hr/loans")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            var user = await RequireRolesAsync(request, ct, PayrollRoles);
            var body = await ReadJsonBodyAsync<LoanRequest>(request, ct);
            await ValidateAsync(body, loanValidator, ct);
            var res = await hrOperations.CreateLoanAsync(body, ActorName(user), ActorRole(user), ct);
            return Results.Json(res, statusCode: StatusCodes.Status201Created);
        });

    [Function("ListPayrollRuns")]
    public Task<IResult> ListPayrollRuns(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "hr/payroll-runs")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(request, ct, PayrollRoles);
            return Results.Ok(await hrOperations.ListPayrollRunsAsync(ct));
        });

    [Function("RunPayroll")]
    public Task<IResult> RunPayroll(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "hr/payroll-runs")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            var user = await RequireRolesAsync(request, ct, PayrollRoles);
            var body = await ReadJsonBodyAsync<PayrollRunRequest>(request, ct);
            await ValidateAsync(body, payrollValidator, ct);
            var res = await hrOperations.RunPayrollAsync(body, ActorName(user), ActorRole(user), ct);
            return Results.Json(res, statusCode: StatusCodes.Status201Created);
        });

    [Function("GetHrSettings")]
    public Task<IResult> GetHrSettings(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "hr/settings")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(request, ct, ReadRoles);
            return Results.Ok(await hrOperations.GetSettingsAsync(ct));
        });

    [Function("SaveHrSettings")]
    public Task<IResult> SaveHrSettings(
        [HttpTrigger(AuthorizationLevel.Anonymous, "put", Route = "hr/settings")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            var user = await RequireRolesAsync(request, ct, HotelRoles.Admin, HotelRoles.GeneralManager, HotelRoles.HrManager);
            var body = await ReadJsonBodyAsync<HrSettingsDto>(request, ct);
            return Results.Ok(await hrOperations.SaveSettingsAsync(body, ActorName(user), ActorRole(user), ct));
        });

    [Function("ListWorkstations")]
    public Task<IResult> ListWorkstations(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "hr/workstations")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(request, ct, AdminWsRoles);
            return Results.Ok(await hrOperations.ListWorkstationsAsync(ct));
        });

    [Function("UpsertWorkstation")]
    public Task<IResult> UpsertWorkstation(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "hr/workstations")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            var user = await RequireRolesAsync(request, ct, AdminWsRoles);
            var body = await ReadJsonBodyAsync<WorkstationRequest>(request, ct);
            await ValidateAsync(body, workstationValidator, ct);
            return Results.Ok(await hrOperations.UpsertWorkstationAsync(body, ActorName(user), ActorRole(user), ct));
        });

    [Function("DeleteWorkstation")]
    public Task<IResult> DeleteWorkstation(
        [HttpTrigger(AuthorizationLevel.Anonymous, "delete", Route = "hr/workstations/{id}")] HttpRequest request,
        string id,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            var user = await RequireRolesAsync(request, ct, AdminWsRoles);
            await hrOperations.DeleteWorkstationAsync(id, ActorName(user), ActorRole(user), ct);
            return Results.NoContent();
        });

    [Function("ListAuditLogs")]
    public Task<IResult> ListAuditLogs(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "hr/audit")] HttpRequest request,
        CancellationToken ct) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(request, ct, ApproveRoles.Concat([HotelRoles.Accountant, HotelRoles.ItAdmin]).ToArray());
            return Results.Ok(await hrOperations.ListAuditLogsAsync(ct));
        });

    private static string ActorName(ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.Name) ?? user.FindFirstValue(ClaimTypes.Email) ?? "User";

    private static string ActorRole(ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.Role) ?? "unknown";
}
