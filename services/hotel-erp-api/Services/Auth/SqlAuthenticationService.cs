using System.Data.Common;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using HotelErp.Api.Services.Sql;
using HotelErp.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;

namespace HotelErp.Api.Services.Auth;

public sealed class SqlAuthenticationService(
    ISqlConnectionFactory connectionFactory,
    IConfiguration configuration) : IAuthenticationService
{
    private readonly PasswordHasher<UserCredential> _passwordHasher = new();
    private readonly JwtSecurityTokenHandler _tokenHandler = new();

    public async Task<LoginResponse?> LoginAsync(LoginRequest request, CancellationToken cancellationToken)
    {
        var user = await FindUserAsync(request.Email.Trim(), cancellationToken);
        if (user is null)
        {
            return null;
        }

        var verification = _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);
        if (verification is PasswordVerificationResult.Failed)
        {
            return null;
        }

        var issuer = configuration["Auth:JwtIssuer"] ?? "hotel-erp";
        var audience = configuration["Auth:JwtAudience"] ?? "hotel-erp-client";
        var expiresAt = DateTimeOffset.UtcNow.AddMinutes(GetTokenLifetimeMinutes());
        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(
            [
                new Claim(JwtRegisteredClaimNames.Sub, user.Id),
                new Claim(JwtRegisteredClaimNames.Email, user.Email),
                new Claim(ClaimTypes.Name, user.DisplayName),
                new Claim(ClaimTypes.Role, user.Role)
            ]),
            Issuer = issuer,
            Audience = audience,
            IssuedAt = DateTime.UtcNow,
            NotBefore = DateTime.UtcNow,
            Expires = expiresAt.UtcDateTime,
            SigningCredentials = new SigningCredentials(GetSigningKey(), SecurityAlgorithms.HmacSha256)
        };

        var token = _tokenHandler.CreateToken(descriptor);
        return new LoginResponse(
            _tokenHandler.WriteToken(token),
            "Bearer",
            expiresAt,
            new AuthenticatedUserDto(user.Id, user.Email, user.DisplayName, user.Role));
    }

    public Task<ClaimsPrincipal?> AuthenticateAsync(HttpRequest request, CancellationToken cancellationToken)
    {
        var authorization = request.Headers.Authorization.ToString();
        if (!authorization.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            return Task.FromResult<ClaimsPrincipal?>(null);
        }

        var token = authorization["Bearer ".Length..].Trim();
        if (token.Length == 0)
        {
            return Task.FromResult<ClaimsPrincipal?>(null);
        }

        try
        {
            var principal = _tokenHandler.ValidateToken(
                token,
                new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = GetSigningKey(),
                    ValidateIssuer = true,
                    ValidIssuer = configuration["Auth:JwtIssuer"] ?? "hotel-erp",
                    ValidateAudience = true,
                    ValidAudience = configuration["Auth:JwtAudience"] ?? "hotel-erp-client",
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromSeconds(30),
                    ValidAlgorithms = [SecurityAlgorithms.HmacSha256]
                },
                out _);
            return Task.FromResult<ClaimsPrincipal?>(principal);
        }
        catch (SecurityTokenException)
        {
            return Task.FromResult<ClaimsPrincipal?>(null);
        }
        catch (ArgumentException)
        {
            return Task.FromResult<ClaimsPrincipal?>(null);
        }
    }

    private async Task<UserCredential?> FindUserAsync(string email, CancellationToken cancellationToken)
    {
        await using var connection = await connectionFactory.OpenAsync(cancellationToken);
        await using var command = connection.CreateCommand();
        command.CommandText = """
            SELECT TOP (1) [Id], [Email], [DisplayName], [Role], [PasswordHash]
            FROM dbo.AppUsers
            WHERE [Email] = @Email AND [IsActive] = 1
            """;
        AddParameter(command, "@Email", email);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
        {
            return null;
        }

        return new UserCredential(
            reader.GetString(0),
            reader.GetString(1),
            reader.GetString(2),
            reader.GetString(3),
            reader.GetString(4));
    }

    private SymmetricSecurityKey GetSigningKey()
    {
        var secret = configuration["Auth:JwtSigningKey"];
        if (string.IsNullOrWhiteSpace(secret) || Encoding.UTF8.GetByteCount(secret) < 32)
        {
            throw new InvalidOperationException(
                "Auth:JwtSigningKey must be configured with at least 32 bytes using user-secrets or an environment setting.");
        }

        return new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
    }

    private int GetTokenLifetimeMinutes() =>
        int.TryParse(configuration["Auth:TokenLifetimeMinutes"], out var minutes)
            ? Math.Clamp(minutes, 5, 1440)
            : 60;

    private static void AddParameter(DbCommand command, string name, object value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value;
        command.Parameters.Add(parameter);
    }

    private sealed record UserCredential(string Id, string Email, string DisplayName, string Role, string PasswordHash);
}
