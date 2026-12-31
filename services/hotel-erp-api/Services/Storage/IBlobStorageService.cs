namespace HotelErp.Api.Services.Storage;

public interface IBlobStorageService
{
    Task<string> UploadAsync(string container, string blobName, Stream content, string? contentType, CancellationToken cancellationToken);
    Task<Stream> DownloadAsync(string container, string blobName, CancellationToken cancellationToken);
    Task<IReadOnlyList<string>> ListAsync(string container, CancellationToken cancellationToken);
    Task DeleteAsync(string container, string blobName, CancellationToken cancellationToken);
    Task<bool> HealthCheckAsync(CancellationToken cancellationToken);
}
