# PulseBoard

PulseBoard is a lightweight service status and incident tracker built with the MERN stack (MongoDB, Express.js, React.js, Node.js).

Small engineering teams often scatter incident updates across chat threads and spreadsheets, making it hard to tell what is currently degraded, who is investigating, or how long outages took to resolve. PulseBoard brings those pieces into one straightforward workspace with a read-only public status page.

## Features

- **Authentication**: Account registration, login, password hashing with `bcryptjs`, and JWT-protected workspace routes.
- **Services Registry**: Create, search, filter (by environment/status), edit, and delete tracked services. Prevents duplicate `(name, environment)` entries and blocks deleting services that still have linked incidents.
- **Incident Lifecycle Tracking**: Declare incidents linked to a service, assign owners, edit details, and transition incidents through `investigating` → `identified` → `monitoring` → `resolved`.
- **Automatic Service Status Rollup**: Recomputes each service's status whenever incidents are created, updated, or deleted (`sev1` → `outage`, `sev2`/`sev3` → `degraded`, otherwise `operational` while preserving manual `maintenance`).
- **Timeline Updates & MTTR**: Append timestamped status updates with optional root-cause notes. Resolving an incident automatically calculates resolution duration (MTTR).
- **Dashboard Summary**: MongoDB aggregation pipelines power KPI cards (healthy services, active incidents, high-priority open, average MTTR), severity breakdowns, and a recent activity feed.
- **Server-Side Filtering & Pagination**: Search, filter by status/severity/service, sort (including severity-rank sorting), and paginate incidents via query parameters.
- **Public Status Page (`/status`)**: Unauthenticated read-only page summarizing production service health, active incidents, and recently resolved incidents.

## Tech Stack

- **Database**: MongoDB with Mongoose ODM
- **Backend**: Node.js (ES Modules), Express.js, Zod validation, JWT, bcryptjs, Helmet, CORS, Morgan
- **Frontend**: React 18, Vite, React Router, Lucide Icons, plain CSS with design tokens
- **Testing**: Node.js built-in test runner (`node:test`), Supertest, `mongodb-memory-server`

## Architecture

```mermaid
flowchart LR
  Browser["React SPA (Vite)"] -->|"REST JSON + Bearer JWT"| API["Express API (server/src)"]
  API -->|"Mongoose ODM"| DB[("MongoDB")]
  API --> Auth["JWT Auth & Zod Validation"]
  API --> Rollup["Service Status Rollup Helper"]
```

```text
.
├── package.json                  # Root convenience scripts
├── docs/screenshots/             # UI screenshots
├── server/
│   ├── .env.example
│   ├── src/
│   │   ├── app.js                # Express app factory (used by index.js and tests)
│   │   ├── index.js              # Connects to MongoDB and starts server
│   │   ├── config/               # Environment loading and Mongoose connection
│   │   ├── models/               # User, Service, Incident schemas + indexes
│   │   ├── validators/           # Zod schemas for request body and query params
│   │   ├── middleware/           # Auth guard, validation, centralized error handler
│   │   ├── controllers/          # Auth, services, incidents, dashboard handlers
│   │   ├── routes/               # Express route modules
│   │   ├── utils/                # AppError and service status rollup logic
│   │   └── scripts/              # Database seed script and in-memory demo runner
│   └── tests/api.test.js         # API integration tests
└── client/
    ├── vite.config.js            # Dev proxy (/api -> http://localhost:5000)
    └── src/
        ├── api/client.js         # Fetch wrapper with token header & error parsing
        ├── context/AuthContext.jsx
        ├── components/           # Layout, modals, badges, banners, empty states
        ├── pages/                # Overview, Services, Incidents, Detail, Auth, Status
        └── utils/format.js       # Labels, relative times, duration formatting
```

## Main API Endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Health check for the API server |
| `GET` | `/api/public/status` | No | Public production status summary |
| `POST` | `/api/auth/register` | No | Create an account and return JWT |
| `POST` | `/api/auth/login` | No | Sign in and return JWT |
| `GET` | `/api/auth/me` | Yes | Return current authenticated user |
| `GET` | `/api/dashboard/summary` | Yes | Aggregated KPIs, breakdowns, recent feed |
| `GET` | `/api/services` | Yes | List services with open incident counts |
| `POST` | `/api/services` | Yes | Create a new service |
| `GET` | `/api/services/:id` | Yes | Fetch service details and recent incidents |
| `PATCH` | `/api/services/:id` | Yes | Update service fields |
| `DELETE` | `/api/services/:id` | Yes | Delete service (409 if incidents exist) |
| `GET` | `/api/incidents` | Yes | Search, filter, sort, paginate incidents |
| `POST` | `/api/incidents` | Yes | Declare an incident and recalculate status |
| `GET` | `/api/incidents/:id` | Yes | Fetch incident with full timeline |
| `PATCH` | `/api/incidents/:id` | Yes | Edit incident metadata/status |
| `POST` | `/api/incidents/:id/updates` | Yes | Append timeline update & change status |
| `DELETE` | `/api/incidents/:id` | Yes | Delete incident and recalculate status |

## Setup & Installation

### Prerequisites

- Node.js 20+ (LTS recommended)
- MongoDB running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection string

### 1. Install dependencies

```bash
npm run install:all
```

### 2. Configure environment variables

Copy `server/.env.example` to `server/.env` and update values:

```bash
cp server/.env.example server/.env
```

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/pulseboard
JWT_SECRET=replace-with-a-strong-random-secret
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173
```

### 3. Seed sample data (optional)

```bash
npm run seed
```

Demo login created by the seed script:
- Email: `alex@pulseboard.dev`
- Password: `Password123!`

Pass `-- --reset` if you want to clear existing collections before seeding:

```bash
npm run seed --prefix server -- --reset
```

## Running the Application

Start the backend and frontend in separate terminals:

```bash
# Terminal 1 — Express API (http://localhost:5000)
npm run dev:server

# Terminal 2 — React app (http://localhost:5173)
npm run dev:client
```

### Quick preview without installing MongoDB

If you don't have MongoDB running locally yet, you can start the API against a temporary in-memory MongoDB preloaded with sample data:

```bash
# Terminal 1 — API with temporary seeded MongoDB
npm run dev:demo

# Terminal 2 — React app
npm run dev:client
```

Data created in `dev:demo` resets when the server stops. Standard `npm run dev:server` and `npm start` always connect to `MONGODB_URI`.

### Production build

```bash
npm run build
```

## Testing

Run the backend integration test suite (uses `node:test`, `supertest`, and an isolated `mongodb-memory-server` instance):

```bash
npm test
```

The test suite (11 tests) verifies:
- Public health and status endpoints
- Registration, duplicate email handling, login, invalid password rejection, invalid JWT handling, and protected route checks
- Request payload validation, malformed `ObjectId` / `serviceId` handling, malformed JSON (`400`), and unknown routes (`404`)
- Service CRUD, case-insensitive unique `(name, environment)` enforcement, partial `PATCH` preservation, and `409` delete protection when incidents exist
- Automatic service status rollup (`sev1` → `outage` → `resolved` → `operational`), reopening resolved incidents, `maintenance` vs `sev4`/`sev1` precedence, manual `operational` override protection, reassignment across two services, same-status timeline updates, and MTTR calculation
- Filtering, severity-rank sorting, and pagination on `/api/incidents`

## Screenshots

![PulseBoard Public Status Page](docs/screenshots/status-page.png)

_Additional console views (Overview, Services, Incidents, Incident Detail) can be captured locally after starting the app._

## AI Development Experience (Code0)

I used the [Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) (`frigga.code0`, powered by GitHub Copilot CLI) during review, debugging, and test hardening. For each task I independently checked every recommendation against MongoDB/Mongoose behavior, the controllers, and automated tests — keeping valid catches and rejecting or correcting inaccurate suggestions.

1. **Architecture & Schema Review (`server/src/models/`)**
   - **How Code0 helped:** Reviewed `User.js`, `Service.js`, and `Incident.js` alongside controller queries. It flagged that the unique `{ name: 1, environment: 1 }` index on `Service` was case-sensitive, that `Incident.environment` duplicated the environment enum instead of reusing `SERVICE_ENVIRONMENTS`, and that the declared text index on `Incident` didn't match the regex search used in `listIncidents`. It also suggested changing `assignee` to a `User` reference and adding a `startedAt` field.
   - **What I verified independently:** Double-checked every suggestion against MongoDB/Mongoose behavior and the controllers:
     - Corrected Code0's suggested `$meta` approach (not valid for unique indexes) to MongoDB's `collation: { locale: 'en', strength: 2 }`.
     - Verified `Incident` already had `index: true` on `service` and `{ createdAt: -1 }`, so no duplicate indexes were added.
     - Verified Code0's note that `.lean()` uses `toJSON` transforms is inaccurate (`.lean()` bypasses `toJSON`), and confirmed controllers map `_id` → `id` manually and `passwordHash` stays hidden via `select: false`.
     - Kept `assignee` as a string for now so on-call names can be logged without requiring user accounts for every responder, and deferred `startedAt` to keep the schema minimal.
   - **Outcome:** Added the case-insensitive collated unique index on `Service`, reused `SERVICE_ENVIRONMENTS` in `Incident.js`, removed the unused text index to avoid extra write overhead, and added a regression test ensuring `"payments api"` in `production` returns `409 Conflict` when `"Payments API"` exists.

2. **Service Status Rollup & Edge Cases (`server/src/utils/serviceStatus.js`)**
   - **How Code0 helped:** Reviewed `recalculateServiceStatus` alongside `incidentController.js` and `serviceController.js`. It caught a dead `=== 'maintenance'` branch in `updateService`, unnecessary recalculation calls when `updateIncident` only edits metadata fields (like `title` or `assignee`), sequential recalculation on service reassignment, and potential concurrent lost updates. It also suggested targeted test cases for `maintenance` vs `sev4`/`sev1` precedence, manual `operational` overrides, and reassignment.
   - **What I verified independently:** Checked each controller branch:
     - Confirmed the dead ternary branch in `updateService` and confirmed `updateIncident` recalculated even when `status`, `severity`, and `serviceId` were unchanged.
     - Verified Code0's "double recalculation on environment change" note was not actually happening (when only `environment` is patched, `req.body.status` is falsy so recalculation is skipped).
     - Kept `getService` read-only to avoid side effects on `GET`, and skipped MongoDB transactions because standalone local MongoDB does not support multi-document transactions without a replica set.
   - **Outcome:** Simplified `updateService`, guarded `updateIncident` recalculation behind `statusChanged || severityChanged || serviceChanged` (running both targets via `Promise.all` on reassignment), and added an integration test covering `maintenance` + `sev4`, `sev1` overriding `maintenance`, manual `operational` override protection, and reassignment across two services.

3. **Frontend Component Refactor / Bug Check (`client/src/pages/IncidentDetailPage.jsx`)**
   - **How Code0 helped:** Reviewed `IncidentDetailPage.jsx` and `client/src/api/client.js`. It caught four real UX/state bugs: stale incident data flashing when switching `/incidents/:id`, field-level validation errors (`err.errors`) being discarded on timeline post failures, the delete confirmation dialog closing even when `DELETE` failed, and `401` auth errors being masked as `"Incident not found."`. It also suggested adding an empty timeline message and `aria-invalid` / `aria-describedby` attributes.
   - **What I verified independently:** Checked against backend schemas:
     - Confirmed Code0's suggestion to omit unchanged `status` in `POST /api/incidents/:id/updates` would fail Zod validation (`status` is required on timeline updates so teams can post progress notes while staying in the same phase).
     - Confirmed Mongoose subdocument `toJSON` already cascades `id` on `updates` entries, and kept the root cause field compact unless resolving or already populated.
   - **Outcome:** Reset form/loading state cleanly with an effect cancellation guard on `id` changes, wired `fieldErrorMap(err.errors)` with `aria-invalid`/`aria-describedby`, added an optional `error` banner to `ConfirmDialog` so failed deletes stay open for retry, separated `401` expired-session feedback from `404` not-found, added an empty-timeline fallback, and verified the production Vite build passes.

4. **Test Coverage & Error Paths (`server/tests/api.test.js`)**
   - **How Code0 helped:** Reviewed `api.test.js` and `server/src/middleware/errorHandler.js`. It confirmed existing error mappings (`CastError`, `11000`, `ValidationError`, `entity.parse.failed`, generic `500`) and identified four missing test cases: reopening a resolved incident, invalid `serviceId` on incident creation, malformed JSON request bodies, invalid/malformed JWTs, and posting a timeline note without changing status.
   - **What I verified independently:** Caught and fixed multiple mistakes in Code0's draft snippets before adding the tests:
     - Code0 used `summary: 'Test'` (only 4 chars, failing Zod's `min(8)` rule) and omitted `status: 'resolved'` when setting up the reopen test.
     - Code0 asserted the reopened `sev1` service would be `operational` (and an open `sev3` service would be `operational`), whereas the rollup logic correctly marks them `outage` and `degraded`.
     - Code0 asserted `res.body.errors` would be an array on malformed JSON, whereas `errorHandler.js` omits `errors` when none are present.
   - **Outcome:** Added the corrected tests for reopening a resolved `sev1` incident, invalid `serviceId`, malformed JSON, invalid JWT, unknown `404` route, and same-status timeline updates. Verified the full suite passes cleanly (`npm test`).

## Known Limitations

- **Single shared workspace**: All authenticated users share the same services and incidents list; role-based permissions (`admin` vs `member`) and multi-tenant teams are not implemented yet.
- **No real-time push updates**: Pages fetch fresh data on load and after mutations rather than streaming via WebSockets or SSE.
- **Manual health status**: Service `healthUrl` values are stored as reference links rather than polled by a scheduled background health-check worker.
- **No automated notifications**: Incident creation and updates do not send emails, Slack messages, or webhooks yet.
- **No frontend unit tests yet**: Automated tests currently cover the REST API and MongoDB layer; UI flows were tested manually in the browser.
