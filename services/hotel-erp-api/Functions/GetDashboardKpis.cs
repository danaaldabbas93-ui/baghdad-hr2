using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hotel;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class GetDashboardKpis(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment,
    IHotelOperations hotelOperations) : FunctionBase(logger, authenticationService, environment)
{
    [Function("GetDashboardKpis")]
    public Task<IResult> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "dashboard/kpis")] HttpRequest request,
        CancellationToken cancellationToken) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(
                request,
                cancellationToken,
                HotelRoles.Admin,
                HotelRoles.GeneralManager,
                HotelRoles.Finance);
            return Results.Ok(await hotelOperations.GetDashboardKpisAsync(cancellationToken));
        });
}
