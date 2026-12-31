using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hotel;
using HotelErp.Api.Services.Messaging;
using HotelErp.Api.Services.Storage;
using HotelErp.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class Health(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment,
    IHotelDataStore dataStore,
    IBlobStorageService blobStorage,
    IMessageBus messageBus) : FunctionBase(logger, authenticationService, environment)
{
    [Function("Health")]
    public Task<IResult> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "health")] HttpRequest request,
        CancellationToken cancellationToken) =>
        ExecuteAsync(async () =>
        {
            var sqlHealth = dataStore.HealthCheckAsync(cancellationToken);
            var blobHealth = blobStorage.HealthCheckAsync(cancellationToken);
            var serviceBusHealth = messageBus.HealthCheckAsync(cancellationToken);
            await Task.WhenAll(sqlHealth, blobHealth, serviceBusHealth);
            var dependencies = new Dictionary<string, bool>
            {
                ["sql"] = await sqlHealth,
                ["blobStorage"] = await blobHealth,
                ["serviceBus"] = await serviceBusHealth
            };
            var essentialHealthy = dependencies["sql"] && dependencies["blobStorage"];
            var response = new HealthResponse(essentialHealthy ? "Healthy" : "Unhealthy", dependencies);
            return Results.Json(
                response,
                statusCode: essentialHealthy
                    ? StatusCodes.Status200OK
                    : StatusCodes.Status503ServiceUnavailable);
        });
}
