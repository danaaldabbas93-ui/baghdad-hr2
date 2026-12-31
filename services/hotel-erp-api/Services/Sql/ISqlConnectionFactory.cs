using System.Data.Common;

namespace HotelErp.Api.Services.Sql;

public interface ISqlConnectionFactory
{
    Task<DbConnection> OpenAsync(CancellationToken cancellationToken);
}
