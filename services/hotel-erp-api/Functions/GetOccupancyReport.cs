using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hotel;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class GetOccupancyReport(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment,
    IHotelOperations hotelOperations) : FunctionBase(logger, authenticationService, environment)
{
    [Function("GetOccupancyReport")]
    public Task<IResult> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "reports/occupancy")] HttpRequest request,
        CancellationToken cancellationToken) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(
                request,
                cancellationToken,
                HotelRoles.Admin,
                HotelRoles.GeneralManager,
                HotelRoles.Finance,
                HotelRoles.FrontDesk);
            var response = await hotelOperations.GetOccupancyReportAsync(
                request.Query["from"],
                request.Query["to"],
                cancellationToken);
            return Results.Ok(response);
        });
}
