using HotelErp.Shared.Contracts;

namespace HotelErp.Api.Services.Hotel;

public sealed record RoomRecord(
    string Id,
    string RoomNumber,
    string RoomType,
    string HousekeepingStatus,
    string FrontDeskStatus,
    string? MaintenanceNote);

public sealed record FolioRecord(
    string Id,
    string ReservationId,
    string GuestName,
    string RoomNumber,
    decimal Balance,
    string Status,
    DateTimeOffset OpenedAt,
    string IdentityDocumentType,
    string IdentityDocumentLastFour,
    string PaymentMethod);

public sealed record NightAuditRecord(
    string Id,
    DateOnly AuditDate,
    decimal PostedRevenue,
    DateTimeOffset CreatedAt);

public sealed record MaintenanceWorkOrderRecord(
    string Id,
    string RoomId,
    string Title,
    string? Description,
    string Priority,
    string Status,
    DateTimeOffset CreatedAt);

public sealed record ChannelSyncMessage(string Scope, DateTimeOffset RequestedAt);

public interface IHotelDataSession
{
    Task<T?> GetAsync<T>(string entityType, string id, CancellationToken cancellationToken);
    Task<IReadOnlyList<T>> ListAsync<T>(string entityType, CancellationToken cancellationToken);
    Task CreateAsync<T>(string entityType, string id, T value, CancellationToken cancellationToken);
    Task<bool> UpdateAsync<T>(
        string entityType,
        string id,
        T value,
        string? expectedStatus,
        string expectedStatusField,
        CancellationToken cancellationToken);
    Task<bool> ExistsByFieldAsync(
        string entityType,
        string jsonField,
        string value,
        CancellationToken cancellationToken);
}

public interface IHotelDataStore : IHotelDataSession
{
    Task<TResult> ExecuteTransactionAsync<TResult>(
        Func<IHotelDataSession, CancellationToken, Task<TResult>> operation,
        CancellationToken cancellationToken);
    Task<bool> HealthCheckAsync(CancellationToken cancellationToken);
}

public interface IHotelOperations
{
    Task<ReservationsResponse> SearchReservationsAsync(
        string? search,
        string? status,
        string? from,
        string? to,
        int limit,
        int offset,
        CancellationToken cancellationToken);
    Task<ReservationResponse> CreateReservationAsync(ReservationRequest request, CancellationToken cancellationToken);
    Task<CheckInResponse> CheckInAsync(string id, CheckInRequest request, CancellationToken cancellationToken);
    Task<CheckOutResponse> CheckOutAsync(string id, CheckOutRequest request, CancellationToken cancellationToken);
    Task<RoomsStatusResponse> GetRoomsStatusAsync(CancellationToken cancellationToken);
    Task<PosPostingResponse> PostPosChargeAsync(PosPostingRequest request, CancellationToken cancellationToken);
    Task<NightAuditResponse> RunNightAuditAsync(NightAuditRequest request, CancellationToken cancellationToken);
    Task<DashboardKpisResponse> GetDashboardKpisAsync(CancellationToken cancellationToken);
    Task<ChannelSyncResponse> RunChannelSyncAsync(ChannelSyncRequest request, CancellationToken cancellationToken);
    Task<OccupancyReportResponse> GetOccupancyReportAsync(string? from, string? to, CancellationToken cancellationToken);
    Task<MaintenanceWorkOrderResponse> CreateWorkOrderAsync(
        MaintenanceWorkOrderRequest request,
        CancellationToken cancellationToken);
}
