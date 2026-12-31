using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hotel;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class GetReservations(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment,
    IHotelOperations hotelOperations) : FunctionBase(logger, authenticationService, environment)
{
    [Function("GetReservations")]
    public Task<IResult> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "reservations")] HttpRequest request,
        CancellationToken cancellationToken) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(
                request,
                cancellationToken,
                HotelRoles.Admin,
                HotelRoles.GeneralManager,
                HotelRoles.FrontDesk,
                HotelRoles.Finance);
            var limit = int.TryParse(request.Query["limit"], out var parsedLimit) ? parsedLimit : 50;
            var offset = int.TryParse(request.Query["offset"], out var parsedOffset) ? parsedOffset : 0;
            var response = await hotelOperations.SearchReservationsAsync(
                request.Query["q"],
                request.Query["status"],
                request.Query["from"],
                request.Query["to"],
                limit,
                offset,
                cancellationToken);
            return Results.Ok(response);
        });
}
