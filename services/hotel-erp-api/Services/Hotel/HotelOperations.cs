using System.Globalization;
using HotelErp.Api.Errors;
using HotelErp.Api.Services.Messaging;
using HotelErp.Shared.Contracts;

namespace HotelErp.Api.Services.Hotel;

public sealed class HotelOperations(IHotelDataStore store, IMessageBus messageBus) : IHotelOperations
{
    public async Task<ReservationsResponse> SearchReservationsAsync(
        string? search,
        string? status,
        string? from,
        string? to,
        int limit,
        int offset,
        CancellationToken cancellationToken)
    {
        var fromDate = ParseOptionalDate(from, "from");
        var toDate = ParseOptionalDate(to, "to");
        if (fromDate.HasValue && toDate.HasValue && fromDate > toDate)
        {
            throw ApiException.BadRequest("'from' must be on or before 'to'.");
        }

        var reservations = await store.ListAsync<ReservationDto>("reservations", cancellationToken);
        var filtered = reservations.Where(reservation =>
                (string.IsNullOrWhiteSpace(search)
                 || reservation.GuestName.Contains(search, StringComparison.OrdinalIgnoreCase)
                 || reservation.ConfirmationCode.Contains(search, StringComparison.OrdinalIgnoreCase)
                 || (reservation.Email?.Contains(search, StringComparison.OrdinalIgnoreCase) ?? false))
                && (string.IsNullOrWhiteSpace(status)
                    || string.Equals(reservation.Status, status, StringComparison.OrdinalIgnoreCase))
                && (!fromDate.HasValue || reservation.CheckOutDate > fromDate.Value)
                && (!toDate.HasValue || reservation.CheckInDate <= toDate.Value))
            .OrderBy(reservation => reservation.CheckInDate)
            .ThenBy(reservation => reservation.ConfirmationCode)
            .ToArray();

        var safeLimit = Math.Clamp(limit, 1, 200);
        var safeOffset = Math.Clamp(offset, 0, 100_000);
        return new ReservationsResponse(filtered.Skip(safeOffset).Take(safeLimit).ToArray(), filtered.Length);
    }

    public async Task<ReservationResponse> CreateReservationAsync(
        ReservationRequest request,
        CancellationToken cancellationToken)
    {
        var id = Guid.NewGuid().ToString("D");
        var confirmationCode = string.IsNullOrWhiteSpace(request.ConfirmationCode)
            ? $"HB-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid():N}"[..30].ToUpperInvariant()
            : request.ConfirmationCode.Trim().ToUpperInvariant();
        var reservation = new ReservationDto(
            id,
            confirmationCode,
            request.GuestName.Trim(),
            NullIfEmpty(request.Email),
            NullIfEmpty(request.Phone),
            request.RoomType.Trim(),
            request.CheckInDate,
            request.CheckOutDate,
            request.Adults,
            request.Children,
            request.Rate,
            request.Channel.Trim(),
            "Confirmed",
            null,
            DateTimeOffset.UtcNow);

        await store.ExecuteTransactionAsync(async (session, ct) =>
        {
            if (await session.ExistsByFieldAsync("reservations", "confirmationCode", confirmationCode, ct))
            {
                throw ApiException.Conflict($"Confirmation code '{confirmationCode}' already exists.");
            }

            await session.CreateAsync("reservations", id, reservation, ct);
            return true;
        }, cancellationToken);

        return new ReservationResponse(reservation);
    }

    public Task<CheckInResponse> CheckInAsync(
        string id,
        CheckInRequest request,
        CancellationToken cancellationToken) =>
        store.ExecuteTransactionAsync(async (session, ct) =>
        {
            var reservation = await session.GetAsync<ReservationDto>("reservations", id, ct)
                ?? throw ApiException.NotFound("Reservation", id);
            if (!string.Equals(reservation.Status, "Confirmed", StringComparison.OrdinalIgnoreCase))
            {
                throw ApiException.Conflict($"Reservation '{id}' is not available for check-in.");
            }

            var rooms = await session.ListAsync<RoomRecord>("rooms", ct);
            var room = rooms.FirstOrDefault(candidate =>
                string.Equals(candidate.FrontDeskStatus, "Vacant Ready", StringComparison.OrdinalIgnoreCase)
                && string.Equals(candidate.RoomType, reservation.RoomType, StringComparison.OrdinalIgnoreCase)
                && (string.IsNullOrWhiteSpace(request.RoomNumber)
                    || string.Equals(candidate.RoomNumber, request.RoomNumber, StringComparison.OrdinalIgnoreCase)));
            if (room is null)
            {
                throw ApiException.Conflict("No vacant ready room is available for this reservation.");
            }

            var folio = new FolioRecord(
                Guid.NewGuid().ToString("D"),
                reservation.Id,
                reservation.GuestName,
                room.RoomNumber,
                0,
                "Open",
                DateTimeOffset.UtcNow,
                request.IdentityDocumentType.Trim(),
                request.IdentityDocumentNumber[^Math.Min(4, request.IdentityDocumentNumber.Length)..],
                request.PaymentMethod.Trim());
            var updatedRoom = room with { FrontDeskStatus = "Occupied", HousekeepingStatus = "Dirty" };
            var updatedReservation = reservation with
            {
                Status = "CheckedIn",
                AssignedRoomNumber = room.RoomNumber
            };

            if (!await session.UpdateAsync("rooms", room.Id, updatedRoom, "Vacant Ready", "frontDeskStatus", ct)
                || !await session.UpdateAsync("reservations", id, updatedReservation, "Confirmed", "status", ct))
            {
                throw ApiException.Conflict("The reservation or room changed while check-in was being processed.");
            }

            await session.CreateAsync("folios", folio.Id, folio, ct);
            return new CheckInResponse(
                new FolioDto(folio.Id, folio.ReservationId, folio.GuestName, folio.RoomNumber, folio.Balance, folio.Status, folio.OpenedAt),
                new RoomAssignment(room.RoomNumber, room.RoomType));
        }, cancellationToken);

    public Task<CheckOutResponse> CheckOutAsync(
        string id,
        CheckOutRequest request,
        CancellationToken cancellationToken) =>
        store.ExecuteTransactionAsync(async (session, ct) =>
        {
            var reservation = await session.GetAsync<ReservationDto>("reservations", id, ct)
                ?? throw ApiException.NotFound("Reservation", id);
            if (!string.Equals(reservation.Status, "CheckedIn", StringComparison.OrdinalIgnoreCase))
            {
                throw ApiException.Conflict($"Reservation '{id}' is not currently checked in.");
            }

            var folio = (await session.ListAsync<FolioRecord>("folios", ct))
                .FirstOrDefault(candidate =>
                    candidate.ReservationId == id
                    && candidate.Status == "Open"
                    && (string.IsNullOrWhiteSpace(request.FolioId) || candidate.Id == request.FolioId))
                ?? throw ApiException.Conflict("No open folio was found for this reservation.");

            var room = (await session.ListAsync<RoomRecord>("rooms", ct))
                .FirstOrDefault(candidate => candidate.RoomNumber == folio.RoomNumber);
            var updatedReservation = reservation with { Status = "CheckedOut" };
            var closedFolio = folio with { Status = "Settled", Balance = 0 };

            if (!await session.UpdateAsync("reservations", id, updatedReservation, "CheckedIn", "status", ct)
                || !await session.UpdateAsync("folios", folio.Id, closedFolio, "Open", "status", ct))
            {
                throw ApiException.Conflict("The reservation or folio changed while check-out was being processed.");
            }

            if (room is not null)
            {
                var vacantRoom = room with { FrontDeskStatus = "Vacant Dirty", HousekeepingStatus = "Dirty" };
                if (!await session.UpdateAsync("rooms", room.Id, vacantRoom, "Occupied", "frontDeskStatus", ct))
                {
                    throw ApiException.Conflict("The room changed while check-out was being processed.");
                }
            }

            var settledAt = DateTimeOffset.UtcNow;
            var settlement = new SettlementDto(folio.Id, folio.Balance, request.PaymentMethod, settledAt);
            var invoice = new InvoiceDto(
                $"INV-{settledAt:yyyyMMdd}-{Guid.NewGuid():N}",
                id,
                folio.Balance,
                settledAt);
            return new CheckOutResponse(settlement, invoice);
        }, cancellationToken);

    public async Task<RoomsStatusResponse> GetRoomsStatusAsync(CancellationToken cancellationToken)
    {
        var rooms = await store.ListAsync<RoomRecord>("rooms", cancellationToken);
        return new RoomsStatusResponse(rooms
            .Select(room => new RoomStatusDto(
                room.Id,
                room.RoomNumber,
                room.RoomType,
                room.HousekeepingStatus,
                room.FrontDeskStatus,
                room.MaintenanceNote))
            .ToArray());
    }

    public Task<PosPostingResponse> PostPosChargeAsync(
        PosPostingRequest request,
        CancellationToken cancellationToken) =>
        store.ExecuteTransactionAsync(async (session, ct) =>
        {
            var folio = await session.GetAsync<FolioRecord>("folios", request.FolioId, ct)
                ?? throw ApiException.NotFound("Folio", request.FolioId);
            if (!string.Equals(folio.Status, "Open", StringComparison.OrdinalIgnoreCase))
            {
                throw ApiException.Conflict("Charges can only be posted to an open folio.");
            }

            var posting = new PosPostingDto(
                Guid.NewGuid().ToString("D"),
                folio.Id,
                request.Outlet.Trim(),
                request.Item.Trim(),
                request.Amount,
                request.Currency.ToUpperInvariant(),
                DateTimeOffset.UtcNow);
            var updatedFolio = folio with { Balance = folio.Balance + posting.Amount };
            await session.CreateAsync("posPostings", posting.Id, posting, ct);
            if (!await session.UpdateAsync("folios", folio.Id, updatedFolio, "Open", "status", ct))
            {
                throw ApiException.Conflict("The folio changed while the charge was being posted.");
            }

            return new PosPostingResponse(posting, updatedFolio.Balance);
        }, cancellationToken);

    public Task<NightAuditResponse> RunNightAuditAsync(
        NightAuditRequest request,
        CancellationToken cancellationToken) =>
        store.ExecuteTransactionAsync(async (session, ct) =>
        {
            var auditDate = request.AuditDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            if (await session.ExistsByFieldAsync("nightAudits", "auditDate", auditDate, ct))
            {
                throw ApiException.Conflict($"Night audit for {auditDate} has already been run.");
            }

            var postings = await session.ListAsync<PosPostingDto>("posPostings", ct);
            var revenue = postings
                .Where(posting => DateOnly.FromDateTime(posting.CreatedAt.UtcDateTime) == request.AuditDate)
                .Sum(posting => posting.Amount);
            var audit = new NightAuditRecord(Guid.NewGuid().ToString("D"), request.AuditDate, revenue, DateTimeOffset.UtcNow);
            await session.CreateAsync("nightAudits", audit.Id, audit, ct);
            return new NightAuditResponse(revenue, Array.Empty<string>());
        }, cancellationToken);

    public async Task<DashboardKpisResponse> GetDashboardKpisAsync(CancellationToken cancellationToken)
    {
        var roomsTask = store.ListAsync<RoomRecord>("rooms", cancellationToken);
        var reservationsTask = store.ListAsync<ReservationDto>("reservations", cancellationToken);
        var postingsTask = store.ListAsync<PosPostingDto>("posPostings", cancellationToken);
        await Task.WhenAll(roomsTask, reservationsTask, postingsTask);
        var rooms = await roomsTask;
        var reservations = await reservationsTask;
        var postings = await postingsTask;
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var occupiedRooms = rooms.Count(room =>
            string.Equals(room.FrontDeskStatus, "Occupied", StringComparison.OrdinalIgnoreCase));
        var occupancy = rooms.Count == 0 ? 0 : Math.Round((decimal)occupiedRooms / rooms.Count * 100, 2);
        var currentReservations = reservations.Where(reservation =>
            reservation.Status is "Confirmed" or "CheckedIn");
        var rates = currentReservations.Select(reservation => reservation.Rate).ToArray();
        var adr = rates.Length == 0 ? 0 : Math.Round(rates.Average(), 2);
        var revenue = postings
            .Where(posting => DateOnly.FromDateTime(posting.CreatedAt.UtcDateTime) == today)
            .Sum(posting => posting.Amount);
        var arrivals = reservations.Count(reservation =>
            reservation.CheckInDate == today
            && string.Equals(reservation.Status, "Confirmed", StringComparison.OrdinalIgnoreCase));

        return new DashboardKpisResponse(occupancy, adr, revenue, arrivals);
    }

    public async Task<ChannelSyncResponse> RunChannelSyncAsync(
        ChannelSyncRequest request,
        CancellationToken cancellationToken)
    {
        var queued = await messageBus.TryPublishAsync(
            "channel-sync",
            new ChannelSyncMessage(request.Scope.ToLowerInvariant(), DateTimeOffset.UtcNow),
            cancellationToken);
        return queued
            ? new ChannelSyncResponse(0, Array.Empty<string>())
            : new ChannelSyncResponse(0, ["Service Bus is unavailable; the synchronization request was not queued."]);
    }

    public async Task<OccupancyReportResponse> GetOccupancyReportAsync(
        string? from,
        string? to,
        CancellationToken cancellationToken)
    {
        var fromDate = ParseOptionalDate(from, "from") ?? DateOnly.FromDateTime(DateTime.UtcNow);
        var toDate = ParseOptionalDate(to, "to") ?? fromDate;
        if (fromDate > toDate)
        {
            throw ApiException.BadRequest("'from' must be on or before 'to'.");
        }

        var days = toDate.DayNumber - fromDate.DayNumber + 1;
        if (days > 366 || toDate == DateOnly.MaxValue)
        {
            throw ApiException.BadRequest("Occupancy reports are limited to 366 days.");
        }

        var roomsTask = store.ListAsync<RoomRecord>("rooms", cancellationToken);
        var reservationsTask = store.ListAsync<ReservationDto>("reservations", cancellationToken);
        await Task.WhenAll(roomsTask, reservationsTask);
        var rooms = await roomsTask;
        var reservations = await reservationsTask;
        var endExclusive = toDate.AddDays(1);
        var occupiedNights = reservations
            .Where(reservation => reservation.Status is "Confirmed" or "CheckedIn" or "CheckedOut")
            .Sum(reservation =>
            {
                var start = reservation.CheckInDate > fromDate ? reservation.CheckInDate : fromDate;
                var end = reservation.CheckOutDate < endExclusive ? reservation.CheckOutDate : endExclusive;
                return Math.Max(0, end.DayNumber - start.DayNumber);
            });
        var availableNights = checked(rooms.Count * days);
        var occupancy = availableNights == 0
            ? 0
            : Math.Round((decimal)occupiedNights / availableNights * 100, 2);

        return new OccupancyReportResponse(
            new OccupancyReportDto(fromDate, toDate, availableNights, occupiedNights, occupancy));
    }

    public async Task<MaintenanceWorkOrderResponse> CreateWorkOrderAsync(
        MaintenanceWorkOrderRequest request,
        CancellationToken cancellationToken)
    {
        var room = await store.GetAsync<RoomRecord>("rooms", request.RoomId, cancellationToken)
            ?? throw ApiException.NotFound("Room", request.RoomId);
        var createdAt = DateTimeOffset.UtcNow;
        var workOrder = new MaintenanceWorkOrderRecord(
            Guid.NewGuid().ToString("D"),
            room.Id,
            request.Title.Trim(),
            NullIfEmpty(request.Description),
            request.Priority,
            "Open",
            createdAt);
        await store.CreateAsync("maintenanceWorkOrders", workOrder.Id, workOrder, cancellationToken);

        return new MaintenanceWorkOrderResponse(
            new MaintenanceWorkOrderDto(
                workOrder.Id,
                workOrder.RoomId,
                workOrder.Title,
                workOrder.Description,
                workOrder.Priority,
                workOrder.Status,
                workOrder.CreatedAt));
    }

    private static DateOnly? ParseOptionalDate(string? value, string parameter)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        if (DateOnly.TryParse(value, CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
        {
            return date;
        }

        throw ApiException.BadRequest($"Query parameter '{parameter}' must be an ISO date (yyyy-MM-dd).");
    }

    private static string? NullIfEmpty(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
