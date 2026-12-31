using System.Text.Json.Serialization;

namespace HotelErp.Shared.Contracts;

[JsonConverter(typeof(JsonStringEnumConverter<ApiErrorCode>))]
public enum ApiErrorCode
{
    VALIDATION_ERROR,
    BAD_REQUEST,
    NOT_FOUND,
    CONFLICT,
    UNAUTHORIZED,
    FORBIDDEN,
    INTERNAL_ERROR
}

public sealed record ApiError(ApiErrorCode Code, string Message, object? Details = null);
public sealed record ApiErrorResponse(ApiError Error);

public sealed record HealthResponse(string Status, IReadOnlyDictionary<string, bool> Dependencies);

public sealed record ReservationRequest
{
    public string GuestName { get; init; } = "";
    public string? Email { get; init; }
    public string? Phone { get; init; }
    public string RoomType { get; init; } = "";
    public DateOnly CheckInDate { get; init; }
    public DateOnly CheckOutDate { get; init; }
    public int Adults { get; init; } = 1;
    public int Children { get; init; }
    public decimal Rate { get; init; }
    public string Channel { get; init; } = "Direct";
    public string? ConfirmationCode { get; init; }
}

public sealed record ReservationDto(
    string Id,
    string ConfirmationCode,
    string GuestName,
    string? Email,
    string? Phone,
    string RoomType,
    DateOnly CheckInDate,
    DateOnly CheckOutDate,
    int Adults,
    int Children,
    decimal Rate,
    string Channel,
    string Status,
    string? AssignedRoomNumber,
    DateTimeOffset CreatedAt);

public sealed record ReservationsResponse(IReadOnlyList<ReservationDto> Reservations, int Total);
public sealed record ReservationResponse(ReservationDto Reservation);

public sealed record CheckInRequest
{
    public string IdentityDocumentType { get; init; } = "";
    public string IdentityDocumentNumber { get; init; } = "";
    public string PaymentMethod { get; init; } = "";
    public string? RoomNumber { get; init; }
}

public sealed record RoomAssignment(string RoomNumber, string RoomType);

public sealed record FolioDto(
    string Id,
    string ReservationId,
    string GuestName,
    string RoomNumber,
    decimal Balance,
    string Status,
    DateTimeOffset OpenedAt);

public sealed record CheckInResponse(FolioDto Folio, RoomAssignment RoomAssignment);

public sealed record CheckOutRequest
{
    public string PaymentMethod { get; init; } = "";
    public string? FolioId { get; init; }
}

public sealed record SettlementDto(string FolioId, decimal AmountPaid, string PaymentMethod, DateTimeOffset SettledAt);
public sealed record InvoiceDto(string InvoiceNumber, string ReservationId, decimal Total, DateTimeOffset IssuedAt);
public sealed record CheckOutResponse(SettlementDto Settlement, InvoiceDto Invoice);

public sealed record RoomStatusDto(
    string Id,
    string RoomNumber,
    string RoomType,
    string HousekeepingStatus,
    string FrontDeskStatus,
    string? MaintenanceNote);

public sealed record RoomsStatusResponse(IReadOnlyList<RoomStatusDto> Rooms);

public sealed record PosPostingRequest
{
    public string FolioId { get; init; } = "";
    public string Outlet { get; init; } = "";
    public string Item { get; init; } = "";
    public decimal Amount { get; init; }
    public string Currency { get; init; } = "JOD";
}

public sealed record PosPostingDto(
    string Id,
    string FolioId,
    string Outlet,
    string Item,
    decimal Amount,
    string Currency,
    DateTimeOffset CreatedAt);

public sealed record PosPostingResponse(PosPostingDto Posting, decimal FolioBalance);

public sealed record NightAuditRequest
{
    public DateOnly AuditDate { get; init; }
}

public sealed record NightAuditResponse(decimal PostedRevenue, IReadOnlyList<string> Exceptions);

public sealed record DashboardKpisDto(decimal Occupancy, decimal Adr, decimal Revenue, int Arrivals);
public sealed record DashboardKpisResponse(
    decimal Occupancy,
    decimal Adr,
    decimal Revenue,
    int Arrivals);

public sealed record ChannelSyncRequest
{
    public string Scope { get; init; } = "all";
}

public sealed record ChannelSyncResponse(int ProcessedChannels, IReadOnlyList<string> Exceptions);

public sealed record OccupancyReportDto(
    DateOnly From,
    DateOnly To,
    int AvailableRoomNights,
    int OccupiedRoomNights,
    decimal Occupancy);

public sealed record OccupancyReportResponse(OccupancyReportDto Report);

public sealed record MaintenanceWorkOrderRequest
{
    public string RoomId { get; init; } = "";
    public string Title { get; init; } = "";
    public string? Description { get; init; }
    public string Priority { get; init; } = "Normal";
}

public sealed record MaintenanceWorkOrderDto(
    string Id,
    string RoomId,
    string Title,
    string? Description,
    string Priority,
    string Status,
    DateTimeOffset CreatedAt);

public sealed record MaintenanceWorkOrderResponse(MaintenanceWorkOrderDto WorkOrder);

public sealed record LoginRequest
{
    public string Email { get; init; } = "";
    public string Password { get; init; } = "";
}

public sealed record AuthenticatedUserDto(string Id, string Email, string DisplayName, string Role);
public sealed record LoginResponse(string AccessToken, string TokenType, DateTimeOffset ExpiresAt, AuthenticatedUserDto User);
