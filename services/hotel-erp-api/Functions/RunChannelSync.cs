using FluentValidation;
using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hotel;
using HotelErp.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class RunChannelSync(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment,
    IHotelOperations hotelOperations,
    IValidator<ChannelSyncRequest> validator) : FunctionBase(logger, authenticationService, environment)
{
    [Function("RunChannelSync")]
    public Task<IResult> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "channel-sync/run")] HttpRequest request,
        CancellationToken cancellationToken) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(
                request,
                cancellationToken,
                HotelRoles.Admin,
                HotelRoles.GeneralManager,
                HotelRoles.FrontDesk);
            var body = await ReadJsonBodyAsync<ChannelSyncRequest>(request, cancellationToken);
            await ValidateAsync(body, validator, cancellationToken);
            var response = await hotelOperations.RunChannelSyncAsync(body, cancellationToken);
            return Results.Json(response, statusCode: StatusCodes.Status202Accepted);
        });
}
