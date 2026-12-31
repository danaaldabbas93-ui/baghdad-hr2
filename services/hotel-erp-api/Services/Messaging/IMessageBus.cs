namespace HotelErp.Api.Services.Messaging;

public interface IMessageBus
{
    Task<bool> TryPublishAsync<T>(string queueName, T message, CancellationToken cancellationToken);
    Task<bool> HealthCheckAsync(CancellationToken cancellationToken);
}
