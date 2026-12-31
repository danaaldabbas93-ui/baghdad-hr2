using System.Data.Common;
using Azure.Core;
using Microsoft.Data.SqlClient;

namespace HotelErp.Api.Services.Sql;

public sealed class SqlConnectionFactory : ISqlConnectionFactory
{
    private static readonly TokenRequestContext SqlTokenRequest =
        new(["https://database.windows.net/.default"]);

    private readonly bool _development;
    private readonly string? _localConnectionString;
    private readonly string? _server;
    private readonly string? _database;
    private readonly TokenCredential _credential;

    public SqlConnectionFactory(IConfiguration configuration, TokenCredential credential)
    {
        _development = configuration["AZURE_FUNCTIONS_ENVIRONMENT"] == "Development";
        _credential = credential;

        if (_development)
        {
            _localConnectionString = configuration.GetConnectionString("Sql");
            if (string.IsNullOrWhiteSpace(_localConnectionString))
            {
                throw new InvalidOperationException("ConnectionStrings:Sql is required in Development.");
            }

            return;
        }

        _server = configuration["Sql:Server"];
        _database = configuration["Sql:Database"];
        if (string.IsNullOrWhiteSpace(_server) || string.IsNullOrWhiteSpace(_database))
        {
            throw new InvalidOperationException("Sql:Server and Sql:Database are required outside Development.");
        }
    }

    public async Task<DbConnection> OpenAsync(CancellationToken cancellationToken)
    {
        var connection = _development
            ? new SqlConnection(_localConnectionString)
            : await CreateManagedIdentityConnectionAsync(cancellationToken);

        try
        {
            for (var attempt = 0; ; attempt++)
            {
                try
                {
                    await connection.OpenAsync(cancellationToken);
                    return connection;
                }
                catch (SqlException exception) when (exception.IsTransient && attempt < 2)
                {
                    await Task.Delay(TimeSpan.FromMilliseconds(200 * (attempt + 1)), cancellationToken);
                }
            }
        }
        catch
        {
            await connection.DisposeAsync();
            throw;
        }
    }

    private async Task<SqlConnection> CreateManagedIdentityConnectionAsync(CancellationToken cancellationToken)
    {
        var token = await _credential.GetTokenAsync(SqlTokenRequest, cancellationToken);
        var connection = new SqlConnectionStringBuilder
        {
            DataSource = _server,
            InitialCatalog = _database,
            Encrypt = true,
            TrustServerCertificate = false,
            ConnectTimeout = 5
        };
        var sqlConnection = new SqlConnection(connection.ConnectionString);
        sqlConnection.AccessToken = token.Token;
        return sqlConnection;
    }
}
