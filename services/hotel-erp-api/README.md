# Hotel ERP API

Azure Functions isolated worker on .NET 10 with ASP.NET Core HTTP integration.

## Local development

1. Start local Azure SQL, Azurite, and the API (Service Bus is an optional enhancement):

   ```powershell
   docker compose up --build
   ```

   The API is available at `http://localhost:8080/api`; the OpenAPI document is at `/api/openapi.json`.
   The Service Bus emulator is optional: `docker compose --profile enhancements up --build`.
2. For Functions Core Tools, run `func start` from this directory. `local.settings.json` is local-only and ignored by Git.
3. Set a local JWT signing key using user-secrets before calling the login endpoint:

   ```powershell
   dotnet user-secrets init
   dotnet user-secrets set "Auth:JwtSigningKey" "<at-least-32-byte-local-key>"
   ```

   Do not reuse this key in Azure. Configure `Auth:JwtSigningKey` through a managed secret store or application setting in deployed environments.

The default local SQL password in `local.settings.json` matches the compose fallback. If `SQL_SA_PASSWORD` is set in the root `.env`, update the local SQL connection string to match.

## Persistence and authentication prerequisites

Azure SQL is the authoritative transactional store. The repository expects a provisioned `dbo.HotelRecords` table with `EntityType`, `Id`, `Payload`, `CreatedAt`, and `UpdatedAt` columns. Login additionally expects `dbo.AppUsers` with `Id`, `Email`, `DisplayName`, `Role`, `PasswordHash`, and `IsActive` columns; password hashes use ASP.NET Core `PasswordHasher<T>`.

No migrations, tables, accounts, or seed data are created by this scaffold. Provision the schema and users through the separately approved database integration workflow before exercising data routes or login. The local compose setup creates an empty `hotel_erp` database only.

Only `AZURE_FUNCTIONS_ENVIRONMENT=Development` selects local SQL, Azurite, and Service Bus connection strings. Every other environment selects SQL and Blob Storage using managed identity; Service Bus remains optional and safely degrades when it is not configured.

## Routes

All Section 8 routes are implemented. Except for health, login, and OpenAPI, endpoints require `Authorization: Bearer <token>`. Request validation uses FluentValidation and error responses use the shared `{ "error": { "code", "message", "details" } }` contract.
