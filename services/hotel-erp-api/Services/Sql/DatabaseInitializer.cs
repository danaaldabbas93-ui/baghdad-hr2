using System.Data.Common;
using System.Text.Json;
using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hotel;
using Microsoft.AspNetCore.Identity;

namespace HotelErp.Api.Services.Sql;

public sealed class DatabaseInitializer(
    ISqlConnectionFactory connectionFactory,
    IConfiguration configuration,
    IHostEnvironment environment,
    ILogger<DatabaseInitializer> logger)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task InitializeAsync(CancellationToken cancellationToken)
    {
        var autoInit = configuration.GetValue<bool?>("Database:AutoInitialize") ?? environment.IsDevelopment();
        if (!autoInit)
        {
            return;
        }

        const int maxAttempts = 10;
        for (var attempt = 1; attempt <= maxAttempts; attempt++)
        {
            try
            {
                await using var connection = await connectionFactory.OpenAsync(cancellationToken);
                await EnsureSchemaAsync(connection, cancellationToken);

                var seedEnabled = configuration.GetValue<bool?>("Seed:Enabled") ?? environment.IsDevelopment();
                if (seedEnabled)
                {
                    await SeedUsersAsync(connection, cancellationToken);
                    await SeedRoomsAsync(connection, cancellationToken);
                }

                logger.LogInformation("Hotel ERP SQL schema and seed check completed.");
                return;
            }
            catch (Exception exception) when (attempt < maxAttempts && exception is not OperationCanceledException)
            {
                logger.LogWarning(
                    exception,
                    "SQL initialization attempt {Attempt}/{MaxAttempts} failed; retrying in 2 seconds.",
                    attempt,
                    maxAttempts);
                await Task.Delay(TimeSpan.FromSeconds(2), cancellationToken);
            }
        }
    }

    private static async Task EnsureSchemaAsync(DbConnection connection, CancellationToken cancellationToken)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = """
            IF OBJECT_ID(N'dbo.AppUsers', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.AppUsers
                (
                    [Id]           NVARCHAR(64)  NOT NULL PRIMARY KEY,
                    [Email]        NVARCHAR(254) NOT NULL,
                    [DisplayName]  NVARCHAR(160) NOT NULL,
                    [Role]         NVARCHAR(64)  NOT NULL,
                    [PasswordHash] NVARCHAR(MAX) NOT NULL,
                    [IsActive]     BIT           NOT NULL DEFAULT (1),
                    [CreatedAt]    DATETIME2     NOT NULL DEFAULT (SYSUTCDATETIME()),
                    [UpdatedAt]    DATETIME2     NOT NULL DEFAULT (SYSUTCDATETIME())
                );
                CREATE UNIQUE INDEX UX_AppUsers_Email ON dbo.AppUsers ([Email]);
            END;

            IF OBJECT_ID(N'dbo.HotelRecords', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.HotelRecords
                (
                    [EntityType] NVARCHAR(64)  NOT NULL,
                    [Id]         NVARCHAR(64)  NOT NULL,
                    [Payload]    NVARCHAR(MAX) NOT NULL,
                    [CreatedAt]  DATETIME2     NOT NULL DEFAULT (SYSUTCDATETIME()),
                    [UpdatedAt]  DATETIME2     NOT NULL DEFAULT (SYSUTCDATETIME()),
                    CONSTRAINT PK_HotelRecords PRIMARY KEY ([EntityType], [Id]),
                    CONSTRAINT CK_HotelRecords_Payload_IsJson CHECK (ISJSON([Payload]) = 1)
                );
                CREATE INDEX IX_HotelRecords_EntityType_CreatedAt
                    ON dbo.HotelRecords ([EntityType], [CreatedAt] DESC);
            END;
            """;
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

    private async Task SeedUsersAsync(DbConnection connection, CancellationToken cancellationToken)
    {
        await using (var countCmd = connection.CreateCommand())
        {
            countCmd.CommandText = "SELECT COUNT(1) FROM dbo.AppUsers";
            if (Convert.ToInt32(await countCmd.ExecuteScalarAsync(cancellationToken)) > 0)
            {
                return;
            }
        }

        var adminEmail = configuration["Seed:AdminEmail"] ?? "admin@jospace.com";
        var adminName = configuration["Seed:AdminDisplayName"] ?? "JO Space Admin";
        var adminPassword = configuration["Seed:AdminPassword"] ?? "ChangeMe!Hotel2026";
        var hasher = new PasswordHasher<object>();
        var passwordHash = hasher.HashPassword(new object(), adminPassword);

        await using var insertCmd = connection.CreateCommand();
        insertCmd.CommandText = """
            INSERT INTO dbo.AppUsers ([Id], [Email], [DisplayName], [Role], [PasswordHash], [IsActive])
            VALUES (@Id, @Email, @DisplayName, @Role, @PasswordHash, 1)
            """;
        AddParameter(insertCmd, "@Id", "usr-admin-001");
        AddParameter(insertCmd, "@Email", adminEmail);
        AddParameter(insertCmd, "@DisplayName", adminName);
        AddParameter(insertCmd, "@Role", HotelRoles.Admin);
        AddParameter(insertCmd, "@PasswordHash", passwordHash);
        await insertCmd.ExecuteNonQueryAsync(cancellationToken);
    }

    private static async Task SeedRoomsAsync(DbConnection connection, CancellationToken cancellationToken)
    {
        await using (var countCmd = connection.CreateCommand())
        {
            countCmd.CommandText = "SELECT COUNT(1) FROM dbo.HotelRecords WHERE [EntityType] = 'rooms'";
            if (Convert.ToInt32(await countCmd.ExecuteScalarAsync(cancellationToken)) > 0)
            {
                return;
            }
        }

        RoomRecord[] rooms =
        [
            new("rm-101", "101", "Standard King", "Clean", "Vacant Ready", null),
            new("rm-102", "102", "Standard Twin", "Clean", "Vacant Ready", null),
            new("rm-201", "201", "Deluxe Suite", "Clean", "Vacant Ready", null),
            new("rm-202", "202", "Executive King", "Dirty", "Vacant Dirty", null),
            new("rm-301", "301", "Royal Suite", "Inspected", "Vacant Ready", null),
            new("rm-302", "302", "Deluxe King", "Clean", "Out of Order", "AC check requested")
        ];

        foreach (var room in rooms)
        {
            await using var insertCmd = connection.CreateCommand();
            insertCmd.CommandText = """
                INSERT INTO dbo.HotelRecords ([EntityType], [Id], [Payload], [CreatedAt], [UpdatedAt])
                VALUES ('rooms', @Id, @Payload, SYSUTCDATETIME(), SYSUTCDATETIME())
                """;
            AddParameter(insertCmd, "@Id", room.Id);
            AddParameter(insertCmd, "@Payload", JsonSerializer.Serialize(room, JsonOptions));
            await insertCmd.ExecuteNonQueryAsync(cancellationToken);
        }
    }

    private static void AddParameter(DbCommand command, string name, object value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value;
        command.Parameters.Add(parameter);
    }
}
