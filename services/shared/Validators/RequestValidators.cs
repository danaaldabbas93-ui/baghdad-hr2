using FluentValidation;
using HotelErp.Shared.Contracts;

namespace HotelErp.Shared.Validators;

public sealed class ReservationRequestValidator : AbstractValidator<ReservationRequest>
{
    public ReservationRequestValidator()
    {
        RuleFor(request => request.GuestName).NotEmpty().MaximumLength(160);
        RuleFor(request => request.Email).EmailAddress().When(request => !string.IsNullOrWhiteSpace(request.Email));
        RuleFor(request => request.Phone).MaximumLength(40);
        RuleFor(request => request.RoomType).NotEmpty().MaximumLength(80);
        RuleFor(request => request.CheckInDate)
            .Must(date => date >= DateOnly.FromDateTime(DateTime.UtcNow))
            .WithMessage("Check-in date cannot be in the past.");
        RuleFor(request => request.CheckOutDate)
            .Must((request, date) => date > request.CheckInDate)
            .WithMessage("Check-out date must be after check-in date.");
        RuleFor(request => request.Adults).InclusiveBetween(1, 20);
        RuleFor(request => request.Children).InclusiveBetween(0, 20);
        RuleFor(request => request.Rate).GreaterThan(0).LessThanOrEqualTo(1_000_000);
        RuleFor(request => request.Channel).NotEmpty().MaximumLength(80);
        RuleFor(request => request.ConfirmationCode).MaximumLength(40);
    }
}

public sealed class CheckInRequestValidator : AbstractValidator<CheckInRequest>
{
    public CheckInRequestValidator()
    {
        RuleFor(request => request.IdentityDocumentType).NotEmpty().MaximumLength(40);
        RuleFor(request => request.IdentityDocumentNumber).NotEmpty().MaximumLength(100);
        RuleFor(request => request.PaymentMethod).NotEmpty().MaximumLength(40);
        RuleFor(request => request.RoomNumber).MaximumLength(20);
    }
}

public sealed class CheckOutRequestValidator : AbstractValidator<CheckOutRequest>
{
    public CheckOutRequestValidator()
    {
        RuleFor(request => request.PaymentMethod).NotEmpty().MaximumLength(40);
        RuleFor(request => request.FolioId).MaximumLength(40);
    }
}

public sealed class PosPostingRequestValidator : AbstractValidator<PosPostingRequest>
{
    public PosPostingRequestValidator()
    {
        RuleFor(request => request.FolioId).NotEmpty().MaximumLength(40);
        RuleFor(request => request.Outlet).NotEmpty().MaximumLength(100);
        RuleFor(request => request.Item).NotEmpty().MaximumLength(200);
        RuleFor(request => request.Amount).GreaterThan(0).LessThanOrEqualTo(1_000_000);
        RuleFor(request => request.Currency).Length(3).Matches("^[A-Z]{3}$");
    }
}

public sealed class NightAuditRequestValidator : AbstractValidator<NightAuditRequest>
{
    public NightAuditRequestValidator()
    {
        RuleFor(request => request.AuditDate)
            .Must(date => date != default && date <= DateOnly.FromDateTime(DateTime.UtcNow))
            .WithMessage("Audit date must be today or earlier.");
    }
}

public sealed class ChannelSyncRequestValidator : AbstractValidator<ChannelSyncRequest>
{
    public ChannelSyncRequestValidator()
    {
        RuleFor(request => request.Scope)
            .Must(scope => new[] { "all", "availability", "rates" }.Contains(scope, StringComparer.OrdinalIgnoreCase))
            .WithMessage("Scope must be all, availability, or rates.");
    }
}

public sealed class MaintenanceWorkOrderRequestValidator : AbstractValidator<MaintenanceWorkOrderRequest>
{
    public MaintenanceWorkOrderRequestValidator()
    {
        RuleFor(request => request.RoomId).NotEmpty().MaximumLength(40);
        RuleFor(request => request.Title).NotEmpty().MaximumLength(160);
        RuleFor(request => request.Description).MaximumLength(2000);
        RuleFor(request => request.Priority)
            .Must(priority => new[] { "Low", "Normal", "High", "Urgent" }.Contains(priority, StringComparer.OrdinalIgnoreCase))
            .WithMessage("Priority must be Low, Normal, High, or Urgent.");
    }
}

public sealed class LoginRequestValidator : AbstractValidator<LoginRequest>
{
    public LoginRequestValidator()
    {
        RuleFor(request => request.Email).NotEmpty().EmailAddress().MaximumLength(254);
        RuleFor(request => request.Password).NotEmpty().MaximumLength(1024);
    }
}
