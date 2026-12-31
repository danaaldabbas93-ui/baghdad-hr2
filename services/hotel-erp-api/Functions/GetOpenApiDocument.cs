using HotelErp.Api.Services.Auth;
using Microsoft.AspNetCore.Http;
using Microsoft.Azure.Functions.Worker;

namespace HotelErp.Api.Functions;

public sealed class GetOpenApiDocument(
    ILogger<FunctionBase> logger,
    IAuthenticationService authenticationService,
    IHostEnvironment environment) : FunctionBase(logger, authenticationService, environment)
{
    private const string Document = """
        {
          "openapi": "3.1.0",
          "info": {
            "title": "JO Space HR & Payroll API",
            "version": "1.1.0",
            "description": "HR and Payroll operations API for JO Space."
          },
          "servers": [{ "url": "/api" }],
          "security": [{ "bearerAuth": [] }],
          "components": {
            "securitySchemes": {
              "bearerAuth": {
                "type": "http",
                "scheme": "bearer",
                "bearerFormat": "JWT"
              }
            },
            "schemas": {
              "Error": {
                "type": "object",
                "required": ["error"],
                "properties": {
                  "error": {
                    "type": "object",
                    "required": ["code", "message", "details"],
                    "properties": {
                      "code": { "type": "string" },
                      "message": { "type": "string" },
                      "details": { "type": ["object", "array", "null"] }
                    }
                  }
                }
              }
            },
            "requestBodies": {
              "Reservation": {
                "required": true,
                "content": { "application/json": { "schema": { "type": "object" } } }
              },
              "CheckIn": {
                "required": true,
                "content": { "application/json": { "schema": { "type": "object" } } }
              },
              "CheckOut": {
                "required": true,
                "content": { "application/json": { "schema": { "type": "object" } } }
              },
              "PosPosting": {
                "required": true,
                "content": { "application/json": { "schema": { "type": "object" } } }
              },
              "NightAudit": {
                "required": true,
                "content": { "application/json": { "schema": { "type": "object" } } }
              },
              "ChannelSync": {
                "required": true,
                "content": { "application/json": { "schema": { "type": "object" } } }
              },
              "MaintenanceWorkOrder": {
                "required": true,
                "content": { "application/json": { "schema": { "type": "object" } } }
              },
              "Login": {
                "required": true,
                "content": { "application/json": { "schema": { "type": "object" } } }
              }
            }
          },
          "paths": {
            "/health": {
              "get": {
                "operationId": "Health",
                "summary": "Check essential dependencies",
                "security": [],
                "responses": {
                  "200": { "description": "Essential dependencies are healthy." },
                  "503": { "description": "An essential dependency is unavailable." }
                }
              }
            },
            "/reservations": {
              "get": {
                "operationId": "GetReservations",
                "summary": "Search reservations",
                "parameters": [
                  { "name": "q", "in": "query", "schema": { "type": "string" } },
                  { "name": "status", "in": "query", "schema": { "type": "string" } },
                  { "name": "from", "in": "query", "schema": { "type": "string", "format": "date" } },
                  { "name": "to", "in": "query", "schema": { "type": "string", "format": "date" } },
                  { "name": "limit", "in": "query", "schema": { "type": "integer", "default": 50 } },
                  { "name": "offset", "in": "query", "schema": { "type": "integer", "default": 0 } }
                ],
                "responses": { "200": { "description": "Reservation results." } }
              },
              "post": {
                "operationId": "CreateReservation",
                "summary": "Create a reservation",
                "requestBody": { "$ref": "#/components/requestBodies/Reservation" },
                "responses": {
                  "201": { "description": "Reservation created." },
                  "409": { "description": "Confirmation code already exists." },
                  "422": { "description": "Request validation failed." }
                }
              }
            },
            "/reservations/{id}/check-in": {
              "post": {
                "operationId": "CheckInReservation",
                "summary": "Check in a guest",
                "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string" } }],
                "requestBody": { "$ref": "#/components/requestBodies/CheckIn" },
                "responses": {
                  "200": { "description": "Guest checked in." },
                  "404": { "description": "Reservation not found." },
                  "409": { "description": "Reservation or room is unavailable." },
                  "422": { "description": "Request validation failed." }
                }
              }
            },
            "/reservations/{id}/check-out": {
              "post": {
                "operationId": "CheckOutReservation",
                "summary": "Check out a guest",
                "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string" } }],
                "requestBody": { "$ref": "#/components/requestBodies/CheckOut" },
                "responses": {
                  "200": { "description": "Folio settled and invoice issued." },
                  "404": { "description": "Reservation not found." },
                  "422": { "description": "Request validation failed." }
                }
              }
            },
            "/rooms/status": {
              "get": {
                "operationId": "GetRoomStatus",
                "summary": "Get room and housekeeping status",
                "responses": { "200": { "description": "Room status list." } }
              }
            },
            "/pos/postings": {
              "post": {
                "operationId": "PostPosPosting",
                "summary": "Post an outlet charge to a guest folio",
                "requestBody": { "$ref": "#/components/requestBodies/PosPosting" },
                "responses": {
                  "201": { "description": "Posting created and folio balance updated." },
                  "409": { "description": "Folio is not open." },
                  "422": { "description": "Request validation failed." }
                }
              }
            },
            "/night-audit/run": {
              "post": {
                "operationId": "RunNightAudit",
                "summary": "Run night audit for a property date",
                "requestBody": { "$ref": "#/components/requestBodies/NightAudit" },
                "responses": {
                  "200": { "description": "Audit completed." },
                  "409": { "description": "Audit already exists." },
                  "422": { "description": "Request validation failed." }
                }
              }
            },
            "/dashboard/kpis": {
              "get": {
                "operationId": "GetDashboardKpis",
                "summary": "Retrieve executive KPIs",
                "responses": { "200": { "description": "Occupancy, ADR, revenue, and arrivals." } }
              }
            },
            "/channel-sync/run": {
              "post": {
                "operationId": "RunChannelSync",
                "summary": "Queue a channel synchronization request",
                "requestBody": { "$ref": "#/components/requestBodies/ChannelSync" },
                "responses": {
                  "202": { "description": "Synchronization accepted or reported as degraded." },
                  "422": { "description": "Request validation failed." }
                }
              }
            },
            "/reports/occupancy": {
              "get": {
                "operationId": "GetOccupancyReport",
                "summary": "Generate occupancy report",
                "parameters": [
                  { "name": "from", "in": "query", "schema": { "type": "string", "format": "date" } },
                  { "name": "to", "in": "query", "schema": { "type": "string", "format": "date" } }
                ],
                "responses": { "200": { "description": "Occupancy report." } }
              }
            },
            "/maintenance/work-orders": {
              "post": {
                "operationId": "CreateMaintenanceWorkOrder",
                "summary": "Create a maintenance work order",
                "requestBody": { "$ref": "#/components/requestBodies/MaintenanceWorkOrder" },
                "responses": {
                  "201": { "description": "Work order created." },
                  "404": { "description": "Room not found." },
                  "422": { "description": "Request validation failed." }
                }
              }
            },
            "/auth/login": {
              "post": {
                "operationId": "Login",
                "summary": "Authenticate an application user",
                "security": [],
                "requestBody": { "$ref": "#/components/requestBodies/Login" },
                "responses": {
                  "200": { "description": "Signed access token." },
                  "401": { "description": "Invalid credentials." },
                  "422": { "description": "Request validation failed." }
                }
              }
            },
            "/auth/me": {
              "get": {
                "operationId": "GetCurrentUser",
                "summary": "Get the authenticated user",
                "responses": {
                  "200": { "description": "Current user profile." },
                  "401": { "description": "Missing or invalid bearer token." }
                }
              }
            }
          }
        }
        """;

    [Function("GetOpenApiDocument")]
    public IResult Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "openapi.json")] HttpRequest request) =>
        Results.Text(Document, "application/json");
}
