using FluentValidation;
using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hotel;
using HotelErp.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class RunNightAudit(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment,
    IHotelOperations hotelOperations,
    IValidator<NightAuditRequest> validator) : FunctionBase(logger, authenticationService, environment)
{
    [Function("RunNightAudit")]
    public Task<IResult> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "night-audit/run")] HttpRequest request,
        CancellationToken cancellationToken) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(
                request,
                cancellationToken,
                HotelRoles.Admin,
                HotelRoles.GeneralManager,
                HotelRoles.Finance);
            var body = await ReadJsonBodyAsync<NightAuditRequest>(request, cancellationToken);
            await ValidateAsync(body, validator, cancellationToken);
            return Results.Ok(await hotelOperations.RunNightAuditAsync(body, cancellationToken));
        });
}
