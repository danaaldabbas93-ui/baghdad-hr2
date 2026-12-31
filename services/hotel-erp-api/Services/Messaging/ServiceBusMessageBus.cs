using System.Text.Json;
using Azure.Messaging.ServiceBus;

namespace HotelErp.Api.Services.Messaging;

public sealed class ServiceBusMessageBus(ServiceBusClient client, ILogger<ServiceBusMessageBus> logger) : IMessageBus
{
    public async Task<bool> TryPublishAsync<T>(string queueName, T message, CancellationToken cancellationToken)
    {
        try
        {
            await using var sender = client.CreateSender(queueName);
            var envelope = new ServiceBusMessage(BinaryData.FromObjectAsJson(message, JsonDefaults.Options))
            {
                ContentType = "application/json"
            };
            await sender.SendMessageAsync(envelope, cancellationToken);
            return true;
        }
        catch (ServiceBusException exception)
        {
            logger.LogWarning(exception, "Service Bus publish failed for queue {QueueName}", queueName);
            return false;
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("Service Bus publish timed out for queue {QueueName}", queueName);
            return false;
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(exception, "Service Bus publish failed for queue {QueueName}", queueName);
            return false;
        }
    }

    public Task<bool> HealthCheckAsync(CancellationToken cancellationToken) => Task.FromResult(true);

    private static class JsonDefaults
    {
        public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);
    }
}
