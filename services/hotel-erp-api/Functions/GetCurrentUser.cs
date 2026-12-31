using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using HotelErp.Api.Errors;
using HotelErp.Api.Services.Auth;
using HotelErp.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class GetCurrentUser(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment) : FunctionBase(logger, authenticationService, environment)
{
    [Function("GetCurrentUser")]
    public Task<IResult> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "auth/me")] HttpRequest request,
        CancellationToken cancellationToken) =>
        ExecuteAsync(async () =>
        {
            var principal = await RequireAuthenticatedUserAsync(request, cancellationToken);
            var id = principal.FindFirst(ClaimTypes.NameIdentifier)?.Value
                ?? principal.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
            var email = principal.FindFirst(ClaimTypes.Email)?.Value
                ?? principal.FindFirst(JwtRegisteredClaimNames.Email)?.Value;
            var name = principal.FindFirst(ClaimTypes.Name)?.Value;
            var role = principal.FindFirst(ClaimTypes.Role)?.Value;
            if (string.IsNullOrWhiteSpace(id)
                || string.IsNullOrWhiteSpace(email)
                || string.IsNullOrWhiteSpace(name)
                || string.IsNullOrWhiteSpace(role))
            {
                throw ApiException.Unauthorized("The access token does not contain a valid user identity.");
            }

            return Results.Ok(new AuthenticatedUserDto(id, email, name, role));
        });
}
