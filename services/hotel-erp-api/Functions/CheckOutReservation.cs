using FluentValidation;
using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hotel;
using HotelErp.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class CheckOutReservation(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment,
    IHotelOperations hotelOperations,
    IValidator<CheckOutRequest> validator) : FunctionBase(logger, authenticationService, environment)
{
    [Function("CheckOutReservation")]
    public Task<IResult> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "reservations/{id}/check-out")] HttpRequest request,
        string id,
        CancellationToken cancellationToken) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(
                request,
                cancellationToken,
                HotelRoles.Admin,
                HotelRoles.GeneralManager,
                HotelRoles.FrontDesk,
                HotelRoles.Cashier);
            var body = await ReadJsonBodyAsync<CheckOutRequest>(request, cancellationToken);
            await ValidateAsync(body, validator, cancellationToken);
            return Results.Ok(await hotelOperations.CheckOutAsync(id, body, cancellationToken));
        });
}
