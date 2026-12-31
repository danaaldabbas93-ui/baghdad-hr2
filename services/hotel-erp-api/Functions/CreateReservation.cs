using FluentValidation;
using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hotel;
using HotelErp.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class CreateReservation(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment,
    IHotelOperations hotelOperations,
    IValidator<ReservationRequest> validator) : FunctionBase(logger, authenticationService, environment)
{
    [Function("CreateReservation")]
    public Task<IResult> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "reservations")] HttpRequest request,
        CancellationToken cancellationToken) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(
                request,
                cancellationToken,
                HotelRoles.Admin,
                HotelRoles.GeneralManager,
                HotelRoles.FrontDesk);
            var body = await ReadJsonBodyAsync<ReservationRequest>(request, cancellationToken);
            await ValidateAsync(body, validator, cancellationToken);
            var response = await hotelOperations.CreateReservationAsync(body, cancellationToken);
            return Results.Json(response, statusCode: StatusCodes.Status201Created);
        });
}
