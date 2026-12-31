namespace HotelErp.Api.Services.Messaging;

public sealed class UnavailableMessageBus(ILogger<UnavailableMessageBus> logger) : IMessageBus
{
    public Task<bool> TryPublishAsync<T>(string queueName, T message, CancellationToken cancellationToken)
    {
        logger.LogWarning("Service Bus is not configured; message to {QueueName} was not sent", queueName);
        return Task.FromResult(false);
    }

    public Task<bool> HealthCheckAsync(CancellationToken cancellationToken) => Task.FromResult(false);
}
