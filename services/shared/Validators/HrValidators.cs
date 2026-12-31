using FluentValidation;
using HotelErp.Shared.Contracts;

namespace HotelErp.Shared.Validators;

public sealed class EmployeeRequestValidator : AbstractValidator<EmployeeRequest>
{
    public EmployeeRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(160);
        RuleFor(x => x.Role).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Department).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Branch).NotEmpty().MaximumLength(100);
        RuleFor(x => x.DailyWorkHours).GreaterThan(0).LessThanOrEqualTo(24);
        RuleFor(x => x.Salary).GreaterThanOrEqualTo(0);
        RuleFor(x => x.Allowances).GreaterThanOrEqualTo(0);

        // JO Space SSC rule: number and registration date must be provided together.
        RuleFor(x => x)
            .Must(x =>
            {
                var hasNum = !string.IsNullOrWhiteSpace(x.SscNumber);
                var hasDate = x.SscRegistrationDate.HasValue;
                return hasNum == hasDate;
            })
            .WithMessage("Social security number and registration date must be provided together.");

        // JO Space SSC rule: registration date cannot precede hire date.
        RuleFor(x => x)
            .Must(x => !x.HireDate.HasValue || !x.SscRegistrationDate.HasValue || x.SscRegistrationDate.Value >= x.HireDate.Value)
            .WithMessage("Social security registration date cannot be earlier than the hire date.");
    }
}

public sealed class ResignationRequestValidator : AbstractValidator<ResignationRequest>
{
    public ResignationRequestValidator()
    {
        RuleFor(x => x.ResignationType)
            .Must(t => t is "Immediate" or "NoticePeriod")
            .WithMessage("ResignationType must be Immediate or NoticePeriod.");
        RuleFor(x => x.EffectiveDate).NotEqual(default(DateOnly));
        RuleFor(x => x.NoticeEndDate)
            .NotNull()
            .When(x => x.ResignationType == "NoticePeriod")
            .WithMessage("NoticeEndDate is required for NoticePeriod resignation.");
        RuleFor(x => x)
            .Must(x => x.ResignationType != "NoticePeriod" || !x.NoticeEndDate.HasValue || x.NoticeEndDate.Value >= x.EffectiveDate)
            .WithMessage("NoticeEndDate must be on or after EffectiveDate.");
    }
}

public sealed class AttendanceRequestValidator : AbstractValidator<AttendanceRequest>
{
    public AttendanceRequestValidator()
    {
        RuleFor(x => x.EmployeeId).NotEmpty().MaximumLength(64);
        RuleFor(x => x.WorkDate).NotEqual(default(DateOnly));
        RuleFor(x => x.OvertimeHours).GreaterThanOrEqualTo(0).LessThanOrEqualTo(24);
        RuleFor(x => x.Deduction).GreaterThanOrEqualTo(0);
    }
}

public sealed class LeaveRequestInputValidator : AbstractValidator<LeaveRequestInput>
{
    public LeaveRequestInputValidator()
    {
        RuleFor(x => x.EmployeeId).NotEmpty().MaximumLength(64);
        RuleFor(x => x.LeaveType).NotEmpty().MaximumLength(64);
        RuleFor(x => x.LeaveDate).NotEqual(default(DateOnly));
        RuleFor(x => x.Days).GreaterThanOrEqualTo(0);
        RuleFor(x => x.Hours).GreaterThanOrEqualTo(0);
    }
}

public sealed class LoanRequestValidator : AbstractValidator<LoanRequest>
{
    public LoanRequestValidator()
    {
        RuleFor(x => x.EmployeeId).NotEmpty().MaximumLength(64);
        RuleFor(x => x.LoanType).NotEmpty().MaximumLength(64);
        RuleFor(x => x.Total).GreaterThan(0);
        RuleFor(x => x.Installment).GreaterThan(0)
            .LessThanOrEqualTo(x => x.Total)
            .WithMessage("Installment cannot exceed total loan amount.");
    }
}

public sealed class PayrollRunRequestValidator : AbstractValidator<PayrollRunRequest>
{
    public PayrollRunRequestValidator()
    {
        RuleFor(x => x.MonthKey)
            .NotEmpty()
            .Matches(@"^\d{4}-(0[1-9]|1[0-2])$")
            .WithMessage("MonthKey must be in yyyy-MM format.");
    }
}

public sealed class WorkstationRequestValidator : AbstractValidator<WorkstationRequest>
{
    public WorkstationRequestValidator()
    {
        RuleFor(x => x.Id).NotEmpty().MaximumLength(64);
        RuleFor(x => x.Ip).NotEmpty().MaximumLength(64);
        RuleFor(x => x.Department).NotEmpty().MaximumLength(100);
    }
}
