using System.Collections.Concurrent;
using System.Text.Json;
using HotelErp.Api.Errors;
using HotelErp.Api.Services.Hotel;
using HotelErp.Api.Services.Messaging;
using HotelErp.Shared.Contracts;
using Xunit;

namespace HotelErp.Api.Tests;

public sealed class HotelOperationsTests
{
    [Fact]
    public async Task CreateReservation_And_CheckIn_CheckOut_FullLifecycle()
    {
        var store = new InMemoryHotelDataStore();
        await store.CreateAsync(
            "rooms",
            "rm-101",
            new RoomRecord("rm-101", "101", "Standard King", "Clean", "Vacant Ready", null),
            CancellationToken.None);
        var operations = new HotelOperations(store, new StubMessageBus(true));
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var created = await operations.CreateReservationAsync(new ReservationRequest
        {
            GuestName = "Layla Hassan",
            RoomType = "Standard King",
            CheckInDate = today,
            CheckOutDate = today.AddDays(2),
            Adults = 2,
            Rate = 150m,
            Channel = "Direct",
            ConfirmationCode = "HB-TEST-001"
        }, CancellationToken.None);

        Assert.Equal("Confirmed", created.Reservation.Status);

        var duplicateEx = await Assert.ThrowsAsync<ApiException>(() => operations.CreateReservationAsync(new ReservationRequest
        {
            GuestName = "Another Guest",
            RoomType = "Standard King",
            CheckInDate = today,
            CheckOutDate = today.AddDays(1),
            Adults = 1,
            Rate = 100m,
            Channel = "Direct",
            ConfirmationCode = "HB-TEST-001"
        }, CancellationToken.None));
        Assert.Equal(ApiErrorCode.CONFLICT, duplicateEx.Code);

        var checkIn = await operations.CheckInAsync(
            created.Reservation.Id,
            new CheckInRequest
            {
                IdentityDocumentType = "Passport",
                IdentityDocumentNumber = "P1234567",
                PaymentMethod = "Card"
            },
            CancellationToken.None);
        Assert.Equal("101", checkIn.RoomAssignment.RoomNumber);

        var posting = await operations.PostPosChargeAsync(new PosPostingRequest
        {
            FolioId = checkIn.Folio.Id,
            Outlet = "Cafe",
            Item = "Coffee",
            Amount = 12.5m,
            Currency = "JOD"
        }, CancellationToken.None);
        Assert.Equal(12.5m, posting.FolioBalance);

        var checkOut = await operations.CheckOutAsync(
            created.Reservation.Id,
            new CheckOutRequest { PaymentMethod = "Card", FolioId = checkIn.Folio.Id },
            CancellationToken.None);
        Assert.Equal(12.5m, checkOut.Settlement.AmountPaid);

        var kpis = await operations.GetDashboardKpisAsync(CancellationToken.None);
        Assert.Equal(12.5m, kpis.Revenue);
    }

    [Fact]
    public async Task RunNightAudit_RejectsDuplicateAuditDate()
    {
        var store = new InMemoryHotelDataStore();
        var operations = new HotelOperations(store, new StubMessageBus(true));
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var first = await operations.RunNightAuditAsync(new NightAuditRequest { AuditDate = today }, CancellationToken.None);
        Assert.Equal(0m, first.PostedRevenue);

        var ex = await Assert.ThrowsAsync<ApiException>(() =>
            operations.RunNightAuditAsync(new NightAuditRequest { AuditDate = today }, CancellationToken.None));
        Assert.Equal(ApiErrorCode.CONFLICT, ex.Code);
    }

    private sealed class StubMessageBus(bool available) : IMessageBus
    {
        public Task<bool> TryPublishAsync<T>(string queueName, T message, CancellationToken cancellationToken) =>
            Task.FromResult(available);

        public Task<bool> HealthCheckAsync(CancellationToken cancellationToken) =>
            Task.FromResult(available);
    }

    private sealed class InMemoryHotelDataStore : IHotelDataStore
    {
        private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
        private readonly ConcurrentDictionary<(string EntityType, string Id), string> _data = new();

        public Task<T?> GetAsync<T>(string entityType, string id, CancellationToken cancellationToken)
        {
            if (_data.TryGetValue((entityType, id), out var json))
            {
                return Task.FromResult(JsonSerializer.Deserialize<T>(json, JsonOptions));
            }
            return Task.FromResult<T?>(default);
        }

        public Task<IReadOnlyList<T>> ListAsync<T>(string entityType, CancellationToken cancellationToken)
        {
            var list = _data
                .Where(kv => kv.Key.EntityType == entityType)
                .Select(kv => JsonSerializer.Deserialize<T>(kv.Value, JsonOptions)!)
                .ToArray();
            return Task.FromResult<IReadOnlyList<T>>(list);
        }

        public Task CreateAsync<T>(string entityType, string id, T value, CancellationToken cancellationToken)
        {
            _data[(entityType, id)] = JsonSerializer.Serialize(value, JsonOptions);
            return Task.CompletedTask;
        }

        public Task<bool> UpdateAsync<T>(
            string entityType,
            string id,
            T value,
            string? expectedStatus,
            string expectedStatusField,
            CancellationToken cancellationToken)
        {
            if (!_data.TryGetValue((entityType, id), out var existing))
            {
                return Task.FromResult(false);
            }

            if (expectedStatus is not null)
            {
                using var doc = JsonDocument.Parse(existing);
                if (!doc.RootElement.TryGetProperty(expectedStatusField, out var prop)
                    || !string.Equals(prop.GetString(), expectedStatus, StringComparison.Ordinal))
                {
                    return Task.FromResult(false);
                }
            }

            _data[(entityType, id)] = JsonSerializer.Serialize(value, JsonOptions);
            return Task.FromResult(true);
        }

        public Task<bool> ExistsByFieldAsync(
            string entityType,
            string jsonField,
            string value,
            CancellationToken cancellationToken)
        {
            foreach (var kv in _data.Where(kv => kv.Key.EntityType == entityType))
            {
                using var doc = JsonDocument.Parse(kv.Value);
                if (doc.RootElement.TryGetProperty(jsonField, out var prop)
                    && string.Equals(prop.GetString(), value, StringComparison.OrdinalIgnoreCase))
                {
                    return Task.FromResult(true);
                }
            }
            return Task.FromResult(false);
        }

        public Task<TResult> ExecuteTransactionAsync<TResult>(
            Func<IHotelDataSession, CancellationToken, Task<TResult>> operation,
            CancellationToken cancellationToken) =>
            operation(this, cancellationToken);

        public Task<bool> HealthCheckAsync(CancellationToken cancellationToken) => Task.FromResult(true);
    }
}
