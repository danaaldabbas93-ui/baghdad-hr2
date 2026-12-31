using System.Data;
using System.Data.Common;
using System.Text.Json;
using HotelErp.Api.Services.Sql;

namespace HotelErp.Api.Services.Hotel;

public sealed class SqlHotelDataStore(
    ISqlConnectionFactory connectionFactory,
    ILogger<SqlHotelDataStore> logger) : IHotelDataStore
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public Task<T?> GetAsync<T>(string entityType, string id, CancellationToken cancellationToken) =>
        UseSessionAsync((session, ct) => session.GetAsync<T>(entityType, id, ct), cancellationToken);

    public Task<IReadOnlyList<T>> ListAsync<T>(string entityType, CancellationToken cancellationToken) =>
        UseSessionAsync((session, ct) => session.ListAsync<T>(entityType, ct), cancellationToken);

    public Task CreateAsync<T>(string entityType, string id, T value, CancellationToken cancellationToken) =>
        UseSessionAsync((session, ct) => session.CreateAsync(entityType, id, value, ct), cancellationToken);

    public Task<bool> UpdateAsync<T>(
        string entityType,
        string id,
        T value,
        string? expectedStatus,
        string expectedStatusField,
        CancellationToken cancellationToken) =>
        UseSessionAsync(
            (session, ct) => session.UpdateAsync(entityType, id, value, expectedStatus, expectedStatusField, ct),
            cancellationToken);

    public Task<bool> ExistsByFieldAsync(
        string entityType,
        string jsonField,
        string value,
        CancellationToken cancellationToken) =>
        UseSessionAsync(
            (session, ct) => session.ExistsByFieldAsync(entityType, jsonField, value, ct),
            cancellationToken);

    public async Task<TResult> ExecuteTransactionAsync<TResult>(
        Func<IHotelDataSession, CancellationToken, Task<TResult>> operation,
        CancellationToken cancellationToken)
    {
        await using var connection = await connectionFactory.OpenAsync(cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        var session = new SqlSession(connection, transaction);

        try
        {
            var result = await operation(session, cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return result;
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task<bool> HealthCheckAsync(CancellationToken cancellationToken)
    {
        try
        {
            await using var connection = await connectionFactory.OpenAsync(cancellationToken);
            await using var command = connection.CreateCommand();
            command.CommandText = "SELECT 1";
            return Convert.ToInt32(await command.ExecuteScalarAsync(cancellationToken)) == 1;
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            logger.LogWarning(exception, "Azure SQL health check failed");
            return false;
        }
    }

    private async Task<T> UseSessionAsync<T>(
        Func<IHotelDataSession, CancellationToken, Task<T>> operation,
        CancellationToken cancellationToken)
    {
        await using var connection = await connectionFactory.OpenAsync(cancellationToken);
        return await operation(new SqlSession(connection, null), cancellationToken);
    }

    private async Task UseSessionAsync(
        Func<IHotelDataSession, CancellationToken, Task> operation,
        CancellationToken cancellationToken)
    {
        await using var connection = await connectionFactory.OpenAsync(cancellationToken);
        await operation(new SqlSession(connection, null), cancellationToken);
    }

    private sealed class SqlSession(DbConnection connection, DbTransaction? transaction) : IHotelDataSession
    {
        public async Task<T?> GetAsync<T>(string entityType, string id, CancellationToken cancellationToken)
        {
            await using var command = CreateCommand(
                "SELECT Payload FROM dbo.HotelRecords WHERE EntityType = @EntityType AND Id = @Id");
            AddParameter(command, "@EntityType", entityType);
            AddParameter(command, "@Id", id);
            var payload = await command.ExecuteScalarAsync(cancellationToken);
            return payload is string json ? JsonSerializer.Deserialize<T>(json, JsonOptions) : default;
        }

        public async Task<IReadOnlyList<T>> ListAsync<T>(string entityType, CancellationToken cancellationToken)
        {
            await using var command = CreateCommand(
                "SELECT Payload FROM dbo.HotelRecords WHERE EntityType = @EntityType ORDER BY CreatedAt DESC");
            AddParameter(command, "@EntityType", entityType);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            var result = new List<T>();
            while (await reader.ReadAsync(cancellationToken))
            {
                var payload = reader.GetString(0);
                var value = JsonSerializer.Deserialize<T>(payload, JsonOptions);
                if (value is not null)
                {
                    result.Add(value);
                }
            }

            return result;
        }

        public async Task CreateAsync<T>(string entityType, string id, T value, CancellationToken cancellationToken)
        {
            await using var command = CreateCommand("""
                INSERT INTO dbo.HotelRecords (EntityType, Id, Payload, CreatedAt, UpdatedAt)
                VALUES (@EntityType, @Id, @Payload, SYSUTCDATETIME(), SYSUTCDATETIME())
                """);
            AddParameter(command, "@EntityType", entityType);
            AddParameter(command, "@Id", id);
            AddParameter(command, "@Payload", JsonSerializer.Serialize(value, JsonOptions));
            await command.ExecuteNonQueryAsync(cancellationToken);
        }

        public async Task<bool> UpdateAsync<T>(
            string entityType,
            string id,
            T value,
            string? expectedStatus,
            string expectedStatusField,
            CancellationToken cancellationToken)
        {
            await using var command = CreateCommand("""
                UPDATE dbo.HotelRecords
                SET Payload = @Payload, UpdatedAt = SYSUTCDATETIME()
                WHERE EntityType = @EntityType
                  AND Id = @Id
                  AND (@ExpectedStatus IS NULL OR JSON_VALUE(Payload, @ExpectedStatusPath) = @ExpectedStatus)
                """);
            AddParameter(command, "@Payload", JsonSerializer.Serialize(value, JsonOptions));
            AddParameter(command, "@EntityType", entityType);
            AddParameter(command, "@Id", id);
            AddParameter(command, "@ExpectedStatus", expectedStatus);
            AddParameter(command, "@ExpectedStatusPath", $"$.{expectedStatusField}");
            return await command.ExecuteNonQueryAsync(cancellationToken) == 1;
        }

        public async Task<bool> ExistsByFieldAsync(
            string entityType,
            string jsonField,
            string value,
            CancellationToken cancellationToken)
        {
            await using var command = CreateCommand("""
                SELECT CASE WHEN EXISTS (
                    SELECT 1
                    FROM dbo.HotelRecords WITH (UPDLOCK, HOLDLOCK)
                    WHERE EntityType = @EntityType
                      AND JSON_VALUE(Payload, @JsonPath) = @Value
                ) THEN 1 ELSE 0 END
                """);
            AddParameter(command, "@EntityType", entityType);
            AddParameter(command, "@JsonPath", $"$.{jsonField}");
            AddParameter(command, "@Value", value);
            return Convert.ToInt32(await command.ExecuteScalarAsync(cancellationToken)) == 1;
        }

        private DbCommand CreateCommand(string commandText)
        {
            var command = connection.CreateCommand();
            command.CommandText = commandText;
            command.CommandTimeout = 15;
            command.Transaction = transaction;
            return command;
        }

        private static void AddParameter(DbCommand command, string name, object? value)
        {
            var parameter = command.CreateParameter();
            parameter.ParameterName = name;
            parameter.Value = value ?? DBNull.Value;
            command.Parameters.Add(parameter);
        }
    }
}
