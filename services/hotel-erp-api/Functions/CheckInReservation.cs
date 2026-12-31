using FluentValidation;
using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hotel;
using HotelErp.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class CheckInReservation(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment,
    IHotelOperations hotelOperations,
    IValidator<CheckInRequest> validator) : FunctionBase(logger, authenticationService, environment)
{
    [Function("CheckInReservation")]
    public Task<IResult> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "reservations/{id}/check-in")] HttpRequest request,
        string id,
        CancellationToken cancellationToken) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(
                request,
                cancellationToken,
                HotelRoles.Admin,
                HotelRoles.GeneralManager,
                HotelRoles.FrontDesk);
            var body = await ReadJsonBodyAsync<CheckInRequest>(request, cancellationToken);
            await ValidateAsync(body, validator, cancellationToken);
            var response = await hotelOperations.CheckInAsync(id, body, cancellationToken);
            return Results.Ok(response);
        });
}
