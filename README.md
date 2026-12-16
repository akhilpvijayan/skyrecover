# SkyRecover

A flight disruption & passenger recovery demo app where an airline operations agent handles a cancelled flight from Dubai (`DXB`), built with **.NET 10**, **EF Core + PostgreSQL (`pgvector` image)**, **SignalR**, **xUnit**, and **Angular 22** (standalone components, signals, Angular Material).

> **Note:** All data is synthetic. No AI, LLM, embedding, or vector code is included—clean DI extension points are provided so you can plug in your own AI/vector implementations.

---

## Project Structure

```text
skyrecover/
├── docker-compose.yml              # PostgreSQL (pgvector/pgvector:pg17)
├── api/
│   ├── SkyRecover.sln
│   ├── SkyRecover.Core/            # Entities, enums, plain C# business rules, DI extension interfaces
│   ├── SkyRecover.Infrastructure/  # EF Core DbContext, SeedData, KeywordPolicySearch
│   ├── SkyRecover.Api/             # ASP.NET Core Web API, SignalR RecoveryHub, ProblemDetails, OpenAPI
│   └── SkyRecover.Tests/           # xUnit unit tests for priority, capacity, meal/hotel & explainer rules
└── web/                            # Angular 22 standalone + signals + Angular Material + SignalR client
```

---

## Prerequisites

- **.NET 10 SDK** (`10.0.x`)
- **Docker Desktop** (for PostgreSQL)
- **Node.js `>= 22.22.3`** (required by Angular CLI 22)

---

## How to Run

### 1. Start PostgreSQL
```powershell
cd D:\Apps\skyrecover
docker compose up -d
```

### 2. Create & Apply EF Core Migration + Run Tests
```powershell
cd D:\Apps\skyrecover\api
dotnet tool restore
dotnet tool run dotnet-ef migrations add InitialCreate --project SkyRecover.Infrastructure --startup-project SkyRecover.Api
dotnet test
```

### 3. Run the .NET 10 API
```powershell
cd D:\Apps\skyrecover\api
dotnet run --project SkyRecover.Api --urls http://localhost:5000
```
- The API automatically applies migrations and seeds 6 DXB flights, 20 passengers, and 6 policy documents (5 policy areas with version history) on startup.
- OpenAPI spec (Development): `http://localhost:5000/openapi/v1.json`
- SignalR Hub: `http://localhost:5000/hubs/recovery`

### 4. Run the Angular 22 Frontend
```powershell
cd D:\Apps\skyrecover\web
npm install
npm start
```
Open `http://localhost:4200`.

---

## Demo Walkthrough

1. On **Flights**, inspect `EK201` (`DXB → LHR`, 12 booked passengers) and click **Cancel Flight**.
2. In **Control Room**, notice how the 12 passengers are ranked by priority:
   - Unaccompanied minor (`+1000`) → Needs assistance (`+500`) → Tight connection `<= 90m` (`+250`) → Loyalty tier (`Platinum +120`, `Gold +80`, `Silver +40`).
   - Top 3 get `EK203` (`+2h 15m`, no meal/hotel).
   - Next 4 get `EK205` (`+4h 30m`, meal voucher).
   - Next 3 get `EK207` (`+9h 00m`, meal voucher + hotel).
   - Bottom 2 have no seats remaining and are marked `ManualHandling`.
3. **Reject** a proposal to release its seat back onto the replacement flight, **Approve** individual proposals, or click **Approve All**.
4. Open a second browser tab to see live **SignalR** updates (`FlightCancelled`, `ProposalUpdated`, `ProposalsApprovedAll`, `DemoReset`).
5. Use **Policy Library** to search active clauses, inspect `POL-DELAY` `v1.0` (superseded) vs `v2.0` (current), or add a new policy document.

---

## Where to Plug in AI

Two async, cancellation-aware interfaces live in `SkyRecover.Core/Interfaces/` and are wired through DI in `api/SkyRecover.Api/Program.cs`:

### 1. Semantic / Vector Policy Search (`IPolicySearch`)
- **Interface:** `api/SkyRecover.Core/Interfaces/IPolicySearch.cs`
  ```csharp
  Task<IReadOnlyList<PolicyClause>> SearchAsync(
      string query,
      int maxResults = 5,
      CancellationToken cancellationToken = default);
  ```
- **Current implementation:** `api/SkyRecover.Infrastructure/Services/KeywordPolicySearch.cs` (keyword scoring over `IsCurrent` clauses).
- **How to plug in vector search:**
  1. Enable the `vector` extension in PostgreSQL (`pgvector/pgvector:pg17` is already in `docker-compose.yml`).
  2. Add an embedding column to `PolicyClause` (and generate embeddings when seeding/creating policies).
  3. Implement `PgVectorPolicySearch : IPolicySearch` in `SkyRecover.Infrastructure`.
  4. Swap the DI registration in `api/SkyRecover.Api/Program.cs`:
     ```csharp
     builder.Services.AddScoped<IPolicySearch, PgVectorPolicySearch>();
     ```

### 2. LLM Explanation & Multilingual Passenger Messaging (`IProposalExplainer`)
- **Interface:** `api/SkyRecover.Core/Interfaces/IProposalExplainer.cs`
  ```csharp
  Task<ProposalExplanationResult> ExplainAsync(
      RecoveryProposal proposal,
      IReadOnlyList<PolicyClause> matchingClauses,
      CancellationToken cancellationToken = default);
  ```
- **Current implementation:** `api/SkyRecover.Core/Services/TemplateProposalExplainer.cs` (deterministic template).
- **How to plug in an LLM:**
  1. Implement `LlmProposalExplainer : IProposalExplainer` in `SkyRecover.Infrastructure` (calling your LLM provider with the proposal details, `proposal.Reasons`, `matchingClauses`, and `proposal.Booking.Passenger.Language`).
  2. Swap the DI registration in `api/SkyRecover.Api/Program.cs`:
     ```csharp
     builder.Services.AddScoped<IProposalExplainer, LlmProposalExplainer>();
     ```
