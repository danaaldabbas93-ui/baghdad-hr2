using Azure;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;

namespace HotelErp.Api.Services.Storage;

public sealed class BlobStorageService(
    BlobServiceClient client,
    ILogger<BlobStorageService> logger) : IBlobStorageService
{
    public async Task<string> UploadAsync(
        string container,
        string blobName,
        Stream content,
        string? contentType,
        CancellationToken cancellationToken)
    {
        var containerClient = client.GetBlobContainerClient(container);
        await containerClient.CreateIfNotExistsAsync(cancellationToken: cancellationToken);
        var blobClient = containerClient.GetBlobClient(blobName);
        await blobClient.UploadAsync(
            content,
            new BlobUploadOptions
            {
                HttpHeaders = new BlobHttpHeaders { ContentType = contentType }
            },
            cancellationToken);
        return blobClient.Uri.ToString();
    }

    public async Task<Stream> DownloadAsync(string container, string blobName, CancellationToken cancellationToken)
    {
        var response = await client.GetBlobContainerClient(container)
            .GetBlobClient(blobName)
            .DownloadStreamingAsync(cancellationToken: cancellationToken);
        return response.Value.Content;
    }

    public async Task<IReadOnlyList<string>> ListAsync(string container, CancellationToken cancellationToken)
    {
        var names = new List<string>();
        await foreach (var blob in client.GetBlobContainerClient(container)
                           .GetBlobsAsync(cancellationToken: cancellationToken))
        {
            names.Add(blob.Name);
        }

        return names;
    }

    public async Task DeleteAsync(string container, string blobName, CancellationToken cancellationToken)
    {
        await client.GetBlobContainerClient(container)
            .GetBlobClient(blobName)
            .DeleteIfExistsAsync(cancellationToken: cancellationToken);
    }

    public async Task<bool> HealthCheckAsync(CancellationToken cancellationToken)
    {
        try
        {
            await client.GetPropertiesAsync(cancellationToken);
            return true;
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            logger.LogWarning(exception, "Blob Storage health check failed");
            return false;
        }
    }
}
