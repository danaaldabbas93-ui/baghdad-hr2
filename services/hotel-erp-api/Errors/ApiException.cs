using HotelErp.Shared.Contracts;

namespace HotelErp.Api.Errors;

public sealed class ApiException : Exception
{
    public ApiException(int statusCode, ApiErrorCode code, string message, object? details = null)
        : base(message)
    {
        StatusCode = statusCode;
        Code = code;
        Details = details;
    }

    public int StatusCode { get; }
    public ApiErrorCode Code { get; }
    public object? Details { get; }

    public static ApiException BadRequest(string message) =>
        new(StatusCodes.Status400BadRequest, ApiErrorCode.BAD_REQUEST, message);

    public static ApiException NotFound(string resource, string id) =>
        new(StatusCodes.Status404NotFound, ApiErrorCode.NOT_FOUND, $"{resource} with ID '{id}' was not found.");

    public static ApiException Conflict(string message) =>
        new(StatusCodes.Status409Conflict, ApiErrorCode.CONFLICT, message);

    public static ApiException Unauthorized(string message = "Authentication is required.") =>
        new(StatusCodes.Status401Unauthorized, ApiErrorCode.UNAUTHORIZED, message);

    public static ApiException Forbidden(string message = "You do not have permission to perform this action.") =>
        new(StatusCodes.Status403Forbidden, ApiErrorCode.FORBIDDEN, message);
}
