using System.Security.Claims;
using FluentValidation;
using HotelErp.Api.Errors;
using HotelErp.Api.Services.Auth;
using HotelErp.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Json;
using Microsoft.Extensions.Options;
using System.Text.Json;

namespace HotelErp.Api.Functions;

public abstract class FunctionBase(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment)
{
    protected async Task<IResult> ExecuteAsync(Func<Task<IResult>> handler)
    {
        try
        {
            return await handler();
        }
        catch (ValidationException exception)
        {
            var details = exception.Errors
                .Select(error => new
                {
                    field = JsonNamingPolicy.CamelCase.ConvertName(error.PropertyName),
                    message = error.ErrorMessage
                })
                .ToArray();
            return Results.Json(
                new ApiErrorResponse(new ApiError(
                    ApiErrorCode.VALIDATION_ERROR,
                    "Request validation failed.",
                    details)),
                statusCode: StatusCodes.Status422UnprocessableEntity);
        }
        catch (ApiException exception)
        {
            logger.LogWarning(
                "Request failed with {ErrorCode}: {ErrorMessage}",
                exception.Code,
                exception.Message);
            return Results.Json(
                new ApiErrorResponse(new ApiError(exception.Code, exception.Message, exception.Details)),
                statusCode: exception.StatusCode);
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Unhandled API request failure");
            var message = environment.IsDevelopment()
                ? exception.Message
                : "An internal error occurred.";
            return Results.Json(
                new ApiErrorResponse(new ApiError(ApiErrorCode.INTERNAL_ERROR, message)),
                statusCode: StatusCodes.Status500InternalServerError);
        }
    }

    protected async Task<ClaimsPrincipal> RequireAuthenticatedUserAsync(
        HttpRequest request,
        CancellationToken cancellationToken)
    {
        var principal = await authenticationService.AuthenticateAsync(request, cancellationToken);
        if (principal?.Identity?.IsAuthenticated != true)
        {
            throw ApiException.Unauthorized();
        }

        request.HttpContext.User = principal;
        return principal;
    }

    protected async Task<ClaimsPrincipal> RequireRolesAsync(
        HttpRequest request,
        CancellationToken cancellationToken,
        params string[] allowedRoles)
    {
        var principal = await RequireAuthenticatedUserAsync(request, cancellationToken);
        if (allowedRoles.Length == 0)
        {
            return principal;
        }

        var hasRole = allowedRoles.Any(role =>
            principal.Claims.Any(claim =>
                claim.Type == ClaimTypes.Role
                && string.Equals(claim.Value, role, StringComparison.OrdinalIgnoreCase)));

        if (!hasRole)
        {
            throw ApiException.Forbidden();
        }

        return principal;
    }

    protected static async Task<T> ReadJsonBodyAsync<T>(HttpRequest request, CancellationToken cancellationToken)
        where T : class
    {
        if (!request.HasJsonContentType())
        {
            throw ApiException.BadRequest("Content-Type must be application/json.");
        }

        if (request.Body.CanSeek)
        {
            request.Body.Position = 0;
        }

        try
        {
            var options = request.HttpContext.RequestServices
                .GetService<IOptions<JsonOptions>>()?.Value.SerializerOptions
                ?? new JsonSerializerOptions(JsonSerializerDefaults.Web);
            return await request.ReadFromJsonAsync<T>(options, cancellationToken)
                ?? throw ApiException.BadRequest("A JSON request body is required.");
        }
        catch (System.Text.Json.JsonException)
        {
            throw ApiException.BadRequest("Request body must contain valid JSON.");
        }
    }

    protected static Task ValidateAsync<T>(
        T value,
        IValidator<T> validator,
        CancellationToken cancellationToken) =>
        validator.ValidateAndThrowAsync(value, cancellationToken);
}
