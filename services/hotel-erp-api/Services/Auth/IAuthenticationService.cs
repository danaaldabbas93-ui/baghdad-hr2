using System.Security.Claims;
using HotelErp.Shared.Contracts;
using Microsoft.AspNetCore.Http;

namespace HotelErp.Api.Services.Auth;

public interface IAuthenticationService
{
    Task<LoginResponse?> LoginAsync(LoginRequest request, CancellationToken cancellationToken);
    Task<ClaimsPrincipal?> AuthenticateAsync(HttpRequest request, CancellationToken cancellationToken);
}
