using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hotel;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class GetRoomStatus(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment,
    IHotelOperations hotelOperations) : FunctionBase(logger, authenticationService, environment)
{
    [Function("GetRoomStatus")]
    public Task<IResult> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "rooms/status")] HttpRequest request,
        CancellationToken cancellationToken) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(
                request,
                cancellationToken,
                HotelRoles.Admin,
                HotelRoles.GeneralManager,
                HotelRoles.FrontDesk,
                HotelRoles.Housekeeping,
                HotelRoles.Maintenance);
            return Results.Ok(await hotelOperations.GetRoomsStatusAsync(cancellationToken));
        });
}
