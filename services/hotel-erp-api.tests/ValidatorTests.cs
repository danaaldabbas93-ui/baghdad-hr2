using HotelErp.Shared.Contracts;
using HotelErp.Shared.Validators;
using Xunit;

namespace HotelErp.Api.Tests;

public sealed class ValidatorTests
{
    [Fact]
    public void ReservationRequestValidator_AcceptsValidRequest()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var validator = new ReservationRequestValidator();
        var request = new ReservationRequest
        {
            GuestName = "Tariq Al-Khatib",
            Email = "tariq@example.com",
            RoomType = "Standard King",
            CheckInDate = today,
            CheckOutDate = today.AddDays(2),
            Adults = 2,
            Children = 0,
            Rate = 120m,
            Channel = "Direct"
        };

        var result = validator.Validate(request);
        Assert.True(result.IsValid);
    }

    [Fact]
    public void ReservationRequestValidator_RejectsCheckOutBeforeCheckIn()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var validator = new ReservationRequestValidator();
        var request = new ReservationRequest
        {
            GuestName = "Tariq",
            RoomType = "Standard King",
            CheckInDate = today.AddDays(2),
            CheckOutDate = today.AddDays(1),
            Adults = 1,
            Rate = 100m,
            Channel = "Direct"
        };

        var result = validator.Validate(request);
        Assert.False(result.IsValid);
    }

    [Fact]
    public void PosPostingRequestValidator_RejectsInvalidCurrency()
    {
        var validator = new PosPostingRequestValidator();
        var request = new PosPostingRequest
        {
            FolioId = "folio-1",
            Outlet = "Main Restaurant",
            Item = "Dinner",
            Amount = 25m,
            Currency = "jod"
        };

        var result = validator.Validate(request);
        Assert.False(result.IsValid);
    }

    [Fact]
    public void LoginRequestValidator_RejectsInvalidEmail()
    {
        var validator = new LoginRequestValidator();
        var result = validator.Validate(new LoginRequest { Email = "not-an-email", Password = "secret" });
        Assert.False(result.IsValid);
    }

    [Fact]
    public void NightAuditRequestValidator_RejectsFutureDate()
    {
        var validator = new NightAuditRequestValidator();
        var result = validator.Validate(new NightAuditRequest
        {
            AuditDate = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(1)
        });
        Assert.False(result.IsValid);
    }
}
