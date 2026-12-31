using FluentValidation;
using HotelErp.Api.Services.Auth;
using HotelErp.Api.Services.Hotel;
using HotelErp.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class PostPosPosting(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment,
    IHotelOperations hotelOperations,
    IValidator<PosPostingRequest> validator) : FunctionBase(logger, authenticationService, environment)
{
    [Function("PostPosPosting")]
    public Task<IResult> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "pos/postings")] HttpRequest request,
        CancellationToken cancellationToken) =>
        ExecuteAsync(async () =>
        {
            await RequireRolesAsync(
                request,
                cancellationToken,
                HotelRoles.Admin,
                HotelRoles.GeneralManager,
                HotelRoles.Cashier,
                HotelRoles.Finance);
            var body = await ReadJsonBodyAsync<PosPostingRequest>(request, cancellationToken);
            await ValidateAsync(body, validator, cancellationToken);
            var response = await hotelOperations.PostPosChargeAsync(body, cancellationToken);
            return Results.Json(response, statusCode: StatusCodes.Status201Created);
        });
}
