using FluentValidation;
using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hotel;
using HotelErp.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class CreateMaintenanceWorkOrder(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment,
    IHotelOperations hotelOperations,
    IValidator<MaintenanceWorkOrderRequest> validator) : FunctionBase(logger, authenticationService, environment)
{
    [Function("CreateMaintenanceWorkOrder")]
    public Task<IResult> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "maintenance/work-orders")] HttpRequest request,
        CancellationToken cancellationToken) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(
                request,
                cancellationToken,
                HotelRoles.Admin,
                HotelRoles.GeneralManager,
                HotelRoles.Maintenance,
                HotelRoles.Housekeeping,
                HotelRoles.FrontDesk);
            var body = await ReadJsonBodyAsync<MaintenanceWorkOrderRequest>(request, cancellationToken);
            await ValidateAsync(body, validator, cancellationToken);
            var response = await hotelOperations.CreateWorkOrderAsync(body, cancellationToken);
            return Results.Json(response, statusCode: StatusCodes.Status201Created);
        });
}
