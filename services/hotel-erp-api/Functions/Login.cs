using FluentValidation;
using HotelErp.Api.Errors;
using HotelErp.Api.Services.Auth;
using HotelErp.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class Login : FunctionBase
{
    private readonly IAuthenticationService _authenticationService;
    private readonly IValidator<LoginRequest> _validator;

    public Login(
        ILogger<FunctionBase> logger,
        IAuthenticationService authenticationService,
        IHostEnvironment environment,
        IValidator<LoginRequest> validator)
        : base(logger, authenticationService, environment)
    {
        _authenticationService = authenticationService;
        _validator = validator;
    }

    [Function("Login")]
    public Task<IResult> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "auth/login")] HttpRequest request,
        CancellationToken cancellationToken) =>
        ExecuteAsync(async () =>
        {
            var body = await ReadJsonBodyAsync<LoginRequest>(request, cancellationToken);
            await ValidateAsync(body, _validator, cancellationToken);
            var response = await _authenticationService.LoginAsync(body, cancellationToken)
                ?? throw ApiException.Unauthorized("Invalid email or password.");
            return Results.Ok(response);
        });
}
