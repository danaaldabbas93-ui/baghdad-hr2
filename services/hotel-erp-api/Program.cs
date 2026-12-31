using Azure.Core;
using Azure.Identity;
using Azure.Messaging.ServiceBus;
using Azure.Monitor.OpenTelemetry.Exporter;
using Azure.Storage.Blobs;
using FluentValidation;
using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hotel;
using HotelErp.Api.Services.Hr;
using HotelErp.Api.Services.Messaging;
using HotelErp.Api.Services.Sql;
using HotelErp.Api.Services.Storage;
using HotelErp.Shared.Validators;
using Microsoft.Azure.Functions.Worker.Builder;
using Microsoft.Azure.Functions.Worker.OpenTelemetry;
using OpenTelemetry.Trace;

var builder = FunctionsApplication.CreateBuilder(args);
builder.ConfigureFunctionsWebApplication();

if (builder.Configuration["AZURE_FUNCTIONS_ENVIRONMENT"] == "Development")
{
    builder.Configuration.AddUserSecrets<Program>(optional: true);
}

var configuration = builder.Configuration;
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
    options.SerializerOptions.PropertyNameCaseInsensitive = true;
});
builder.Services.AddSingleton<TokenCredential>(_ => new DefaultAzureCredential());
builder.Services.AddSingleton<ISqlConnectionFactory, SqlConnectionFactory>();
builder.Services.AddSingleton<DatabaseInitializer>();
builder.Services.AddSingleton<IHotelDataStore, SqlHotelDataStore>();
builder.Services.AddSingleton<IHotelOperations, HotelOperations>();
builder.Services.AddSingleton<IHrOperations, HrOperations>();
builder.Services.AddSingleton<IAuthenticationService, SqlAuthenticationService>();
builder.Services.AddValidatorsFromAssemblyContaining<ReservationRequestValidator>();

builder.Services.AddSingleton(sp =>
{
    var credential = sp.GetRequiredService<TokenCredential>();
    var options = new BlobClientOptions();
    options.Retry.Mode = RetryMode.Exponential;
    options.Retry.MaxRetries = 3;
    options.Retry.NetworkTimeout = TimeSpan.FromSeconds(15);

    if (configuration["AZURE_FUNCTIONS_ENVIRONMENT"] == "Development")
    {
        var connectionString = configuration.GetConnectionString("Storage");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException("ConnectionStrings:Storage is required in Development.");
        }

        return new BlobServiceClient(connectionString, options);
    }

    var endpoint = configuration["Storage:Endpoint"];
    if (!Uri.TryCreate(endpoint, UriKind.Absolute, out var storageEndpoint)
        || storageEndpoint.Scheme != Uri.UriSchemeHttps)
    {
        throw new InvalidOperationException("Storage:Endpoint must be an HTTPS Blob Storage endpoint outside Development.");
    }

    return new BlobServiceClient(storageEndpoint, credential, options);
});
builder.Services.AddSingleton<IBlobStorageService, BlobStorageService>();
builder.Services.AddSingleton<IMessageBus>(sp => CreateMessageBus(
    configuration,
    sp.GetRequiredService<TokenCredential>(),
    sp.GetRequiredService<ILogger<UnavailableMessageBus>>(),
    sp.GetRequiredService<ILogger<ServiceBusMessageBus>>()));

var openTelemetry = builder.Services.AddOpenTelemetry().UseFunctionsWorkerDefaults();
if (!string.IsNullOrWhiteSpace(configuration["APPLICATIONINSIGHTS_CONNECTION_STRING"]))
{
    openTelemetry.UseAzureMonitorExporter(options =>
        options.ConnectionString = configuration["APPLICATIONINSIGHTS_CONNECTION_STRING"]);
}

var host = builder.Build();
await host.Services.GetRequiredService<DatabaseInitializer>().InitializeAsync(CancellationToken.None);
await host.RunAsync();

static IMessageBus CreateMessageBus(
    IConfiguration configuration,
    TokenCredential credential,
    ILogger<UnavailableMessageBus> unavailableLogger,
    ILogger<ServiceBusMessageBus> serviceBusLogger)
{
    try
    {
        var options = new ServiceBusClientOptions
        {
            RetryOptions = new ServiceBusRetryOptions
            {
                Mode = ServiceBusRetryMode.Exponential,
                MaxRetries = 3,
                TryTimeout = TimeSpan.FromSeconds(15)
            }
        };

        if (configuration["AZURE_FUNCTIONS_ENVIRONMENT"] == "Development")
        {
            var connectionString = configuration.GetConnectionString("ServiceBus");
            if (string.IsNullOrWhiteSpace(connectionString))
            {
                return new UnavailableMessageBus(unavailableLogger);
            }

            return new ServiceBusMessageBus(new ServiceBusClient(connectionString, options), serviceBusLogger);
        }

        var namespaceName = configuration["ServiceBus:FullyQualifiedNamespace"];
        return string.IsNullOrWhiteSpace(namespaceName)
            ? new UnavailableMessageBus(unavailableLogger)
            : new ServiceBusMessageBus(new ServiceBusClient(namespaceName, credential, options), serviceBusLogger);
    }
    catch (Exception exception)
    {
        unavailableLogger.LogWarning(exception, "Service Bus enhancement is unavailable; continuing without it");
        return new UnavailableMessageBus(unavailableLogger);
    }
}
