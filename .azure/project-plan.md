# Project Plan

**Status**: In Progress
**Created**: 2026-12-29
**Mode**: NEW

---

## 1. Project Overview

**Goal**: Build a bilingual hotel ERP for a 4/5-star property, integrating reservations, front desk, rooms and housekeeping, POS and F&B, accounting, procurement and inventory, HR and payroll, maintenance, events, revenue management, guest CRM, channel distribution, and executive reporting.

**App Type**: SPA + API

**API Login**: Yes

**Mode**: NEW

**Deployment Plan**: No deployment plan found

---

## 2. Backend - Azure Functions

| Component | Technology |
|-----------|------------|
| **Language** | C# |
| **Runtime** | .NET |
| **Framework** | Azure Functions |
| **Package Manager** | dotnet (NuGet) |
| **Test Runner** | xUnit |
| **Mocking Library** | NSubstitute |
| **Test Command** | dotnet test |
| **Orchestration** | docker-compose |

The backend is organized around hotel domains rather than a monolithic set of endpoints. Core services include property and room configuration, reservations, stays and folios, POS posting, accounting, inventory, purchasing, HR, maintenance, event operations, channel synchronization, and reporting. Azure Functions expose REST APIs and scheduled jobs for night audit, channel updates, backups, reporting, tax/official reports, and payroll.

---

## 3. Frontend - Web App

| Component | Technology |
|-----------|------------|
| **Language** | TypeScript |
| **Framework** | React + Vite |
| **Package Manager** | npm |
| **Test Runner** | vitest |
| **Mocking Library** | vi.mock |
| **Test Command** | npm test |

The frontend is a data-dense hospitality operations console with a separate tenant-aware shell for management and property roles. Arabic is the initial default, with English support and RTL/LTR layouts.

---

## 4. Services Required

| Azure Service | Role in App | Environment Variable | Default Value (Local) | Classification |
|---------------|-------------|----------------------|-----------------------|----------------|
| Azure SQL | Primary transactional ERP database | ConnectionStrings:Sql | localhost SQL emulation | Essential |
| PostgreSQL | Optional secondary operational/reporting store | ConnectionStrings:AppDb | postgresql://localhost:5432/hotel_erp | Enhancement |
| Blob Storage | Identity documents, contracts, invoices, and images | ConnectionStrings:Storage | Azurite | Essential |
| Azure Functions Storage | Azure Functions runtime and scheduled job storage | ConnectionStrings:Storage | Azurite | Essential |
| Service Bus | Reliable asynchronous channel, payment, and integration messages | ConnectionStrings:ServiceBus | Local emulator | Enhancement |
| Application Insights | Telemetry, traces, performance and failure monitoring | APPLICATIONINSIGHTS_CONNECTION_STRING | Local console logging | Enhancement |

Azure SQL is the authoritative transactional store unless the implementation plan explicitly replaces it. PostgreSQL is retained as a confirmed requirement option but must not be populated with duplicate hotel transactions without a documented reporting or migration purpose.

---

## 5. Prerequisites

### Run

| Tool | Service(s) | Installed | Version |
|------|------------|-----------|---------|
| Node.js | frontend | ✅ | 26.15.1 |
| npm | frontend | ✅ | 11.21.3 |
| C# / .NET SDK | backend | ❓ | SDK not confirmed |
| Azure Functions Core Tools | backend | ❓ | Not found by current scan |
| Azure CLI | backend, Services Required | ❓ | Not found by current scan |
| Git | * | ✅ | 2.56.1.windows.2 |

### Debug

| Tool | Service(s) | Installed | Version |
|------|------------|-----------|---------|
| Docker | frontend, backend, data stores | ✅ | 29.10.2 |
| Docker Compose | frontend, backend, data stores | ✅ | v5.8.1 |
| VS Code Azure Functions extension | backend | ❓ | ms-azuretools.vscode-azurefunctions |
| VS Code Azure Resources extension | backend, Services Required | ❓ | ms-azuretools.vscode-azureresourcegroups |
| VS Code C# Dev Kit | backend | ❓ | ms-dotnettools.csdevkit |
| VS Code Docker extension | frontend, backend, data stores | ✅ | ms-azuretools.vscode-docker |

Before proceeding, confirm all ❓ tools are installed. Azure Functions Core Tools and Azure CLI are required for local Functions execution and Azure resource workflows.

---

## 6. Design System & UI

**Component Library**: Fluent UI v9

**Style Direction**: Premium hospitality operations console with a warm ivory surface, restrained teal brand accent, clear room and reservation status colors, and dense but comfortable tables.

**Typography**: Segoe UI Variable

### Color Palette

| Token | Hex | Usage |
|-------|-----|-------|
| `primary` | `#0F766E` | Reservation actions, primary navigation, confirm buttons |
| `accent` | `#C58A3A` | Premium service highlights, loyalty markers and revenue emphasis |
| `surface` | `#F7F5F0` | Page and workspace backgrounds |
| `text` | `#18312F` | Primary labels, names and operational values |
| `muted` | `#667875` | Captions, timestamps and secondary metadata |
| `border` | `#D8DFDC` | Table separators, card borders and form controls |

### Pages

| Page | Route | Purpose | Layout |
|------|-------|---------|--------|
| Executive Dashboard | `/` | Monitor occupancy, revenue, arrivals, departures and alerts | header, sidebar, grid, table, actions |
| Reservations | `/reservations` | Search, create and manage guest bookings | header, sidebar, actions, table, tabs, modal |
| Front Desk | `/front-desk` | Handle arrivals, departures, folios and guest registration | header, sidebar, tabs, table, action-bar |
| Rooms and Housekeeping | `/rooms` | Coordinate room status, cleaning and maintenance | header, sidebar, grid, tabs, table |
| Restaurants and POS | `/pos` | Post food, beverage and room-service charges | header, sidebar, table, form, actions |
| Finance and Night Audit | `/finance` | Review folios, night audit, postings and accounts | header, sidebar, table, tabs, modal |
| Procurement and Inventory | `/inventory` | Manage purchase requests, receiving, stock and suppliers | header, sidebar, table, form, actions |
| Human Resources | `/hr` | Manage employees, attendance, leave and payroll | header, sidebar, table, tabs, form |
| Maintenance | `/maintenance` | Track defects, work orders and preventive schedules | header, sidebar, grid, table, form |
| Events and Banquets | `/events` | Schedule halls, quotations, contracts and event services | header, sidebar, table, tabs, modal |
| Revenue and Pricing | `/revenue` | Analyze occupancy, rates, forecasts and channel performance | header, sidebar, grid, table, tabs |
| Guest Profiles and Loyalty | `/guests` | Preserve guest preferences, history and loyalty status | header, sidebar, list, table, form |
| Channel Management | `/channels` | Synchronize inventory and rates across OTA channels | header, sidebar, table, action-bar, modal |
| Reports and Settings | `/reports` | Configure reports, taxes, users, property and integrations | header, sidebar, tabs, table, form |

### Sample Content

```
Executive Dashboard — KPIs:
| Metric | Value | Period | Status |
| Occupancy | 87.4% | Tonight | On target |
| ADR | 118 JOD | Tonight | +6.2% |
| Arrivals | 42 | Today | 31 checked in |
| Room revenue | 18,940 JOD | Today | Posted |

Reservations — Primary entity:
| Confirmation | Guest | Room | Dates | Channel | Status |
| HB-260329 | Omar Al-Majali | Deluxe King 407 | 29 Apr–02 May | Booking.com | Confirmed |
| HB-260330 | Sara Haddad | Executive 612 | 29 Apr–01 May | Direct | Checked in |
| HB-260331 | James Wilson | Suite 801 | 30 Apr–03 May | Expedia | Pending |

Rooms and Housekeeping — Primary entity:
| Room | Type | Housekeeping | Front Desk | Maintenance |
| 407 | Deluxe King | Clean | Vacant Ready | None |
| 612 | Executive | Occupied | Occupied | None |
| 801 | Royal Suite | Inspection | Reserved | AC check |

Restaurants and POS — Folio postings:
| Outlet | Table/Room | Item | Amount | Status |
| Levantine Restaurant | Room 612 | Dinner for 2 | 48 JOD | Posted |
| Lobby Lounge | Table 14 | Arabic coffee | 12 JOD | Open |
| Room Service | Room 407 | Breakfast | 21 JOD | Posted |

Finance and Night Audit — Review:
| Folio | Guest | Room Revenue | POS | Taxes | Balance |
| 14288 | Omar Al-Majali | 354 JOD | 48 JOD | 28.92 JOD | 430.92 JOD |
| 14291 | Sara Haddad | 236 JOD | 21 JOD | 18.48 JOD | 275.48 JOD |

Reports and Settings — Operational defaults:
| Property | Currency | Time Zone | Language |
| Amman Grand Hotel | JOD | Asia/Amman | Arabic / English |
```

---

## 7. Project Structure

```
hotel-erp/
├── .azure/
│   ├── project-plan.md
│   └── .preview-temp/
├── services/
│   ├── hotel-erp-api/
│   │   ├── host.json
│   │   ├── local.settings.json
│   │   ├── HotelErp.Api.csproj
│   │   └── src/
│   │       ├── Functions/
│   │       ├── Domains/
│   │       ├── Services/
│   │       ├── Integrations/
│   │       ├── Persistence/
│   │       └── Tests/
│   ├── hotel-erp-web/
│   │   ├── package.json
│   │   ├── vite.config.ts
│   │   └── src/
│   │       ├── api/
│   │       ├── components/
│   │       ├── pages/
│   │       └── i18n/
│   └── shared/
│       ├── contracts/
│       └── schemas/
├── docker-compose.yml
├── azure.yaml
└── README.md
```

---

## 8. Route Definitions

| # | Method | Path | Description | Request Body | Response Body | Status Codes |
|---|--------|------|-------------|-------------|--------------|-------------|
| 1 | GET | `/api/health` | Health check | — | `{ status, dependencies }` | 200, 503 |
| 2 | GET | `/api/reservations` | Search and list reservations | — | `{ reservations, total }` | 200 |
| 3 | POST | `/api/reservations` | Create a reservation | Reservation details | `{ reservation }` | 201, 422, 409 |
| 4 | POST | `/api/reservations/{id}/check-in` | Check in a guest | Identity and payment details | `{ folio, roomAssignment }` | 200, 422, 409 |
| 5 | POST | `/api/reservations/{id}/check-out` | Check out a guest | Payment and folio details | `{ settlement, invoice }` | 200, 422 |
| 6 | GET | `/api/rooms/status` | Get room and housekeeping status | — | `{ rooms }` | 200 |
| 7 | POST | `/api/pos/postings` | Post restaurant or outlet charge | POS posting details | `{ posting, folioBalance }` | 201, 422 |
| 8 | POST | `/api/night-audit/run` | Run night audit for the property | Audit date | `{ postedRevenue, exceptions }` | 200, 409 |
| 9 | GET | `/api/dashboard/kpis` | Retrieve executive KPI data | — | `{ occupancy, adr, revenue, arrivals }` | 200 |
| 10 | POST | `/api/channel-sync/run` | Synchronize channel inventory and rates | Sync scope | `{ processedChannels, exceptions }` | 202, 422 |
| 11 | GET | `/api/reports/occupancy` | Generate occupancy report | Query filters | `{ report }` | 200 |
| 12 | POST | `/api/maintenance/work-orders` | Create a maintenance work order | Work order details | `{ workOrder }` | 201, 422 |

---

## 9. Next Steps

1. Run **azure-project-scaffold** to execute this plan
2. Run **azure-project-integrate** to wire the frontend to live data, create migrations, and smoke-test the backend
3. Run **azure-debug-plan** → **azure-debug-generate** for Docker emulators and VS Code debugging
4. Run the **azure-deploy** agent when ready for Azure architecture, cost estimation, IaC, provisioning, and health verification
