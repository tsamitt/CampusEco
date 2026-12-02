# CampusEco

**MNSU-CampusEco** is a full-stack logistics system that coordinates the delivery of student packages, mail, and campus equipment from a single central hub to residence halls, offices, and academic buildings using electric delivery carts operated by student workers.

Built for **CIS 483/583: Web Applications & User Interface Design**, Minnesota State University, Mankato, Fall 2026.

## The Problem

MNSU is consolidating campus deliveries at one central hub instead of allowing independent couriers to drive around campus. CampusEco is the software that makes that hub work: it routes packages from intake to final destination, gives delivery crews a live queue to work from, and lets recipients track and confirm their own deliveries.

## Who Uses It

Three user types, each with a dedicated portal and sign-in:

| Portal | Page | User | What they do |
|---|---|---|---|
| Operator | `operatorMain.html` | **Central Hub Operators** | Check packages in (barcode, dimensions, weight, destination building, locker, priority, recipient email) and watch package activity and urgent deliveries |
| Courier | `courier.html` | **Eco-Transit Crews** | See the route queue, claim deliveries, update status (Loaded, En Route, Delivered), report cart battery levels |
| End user | `tracking.html` | **Students, Faculty & Staff** | Sign in, see only the packages addressed to their email, track live status, sign off on receipt, set delivery preferences |

## Tech Stack

| Layer | Technology |
|---|---|
| Front end | React 19 with Vite |
| API | ASP.NET Core Web API (C#, .NET 10) with Entity Framework Core 9 |
| Database | MySQL 8.4 (`campuseco` database) |
| Telemetry service | Node.js (separate service, simulates cart activity and low-battery alerts) |

```
React (localhost:5173) --fetch/JSON--> C# API (localhost:5080) --EF Core--> MySQL (localhost:3306)
React (optional)       --fetch/JSON--> Node service (localhost:3001)
```

## Quick Start

You need Node.js, the .NET 10 SDK, and MySQL Server 8.4. Full database and API setup (versions, scripts, troubleshooting) is in [`backend/README.md`](backend/README.md). The short version:

1. **Clone** the repo and switch to the `react-conversion` branch.
2. **Create the database** (from `backend/`; PowerShell has no `<` redirection, so use `source`):
   ```
   mysql -u root -p -e "source db/00_create_database_and_user.sql"
   mysql -u campuseco -pcampuseco_dev campuseco -e "source db/01_schema.sql"
   mysql -u campuseco -pcampuseco_dev campuseco -e "source db/02_seed.sql"
   ```
3. **Start the API** (from `backend/CampusEco.Api`):
   ```
   dotnet run
   ```
   Check http://localhost:5080/api/health. It should return `{"api":"up","database":"connected"}`.
4. **Start the React app** (from the repo root):
   ```
   npm install
   npm run dev
   ```
   Open http://localhost:5173/ for the operator dashboard.
5. **Optional, Node telemetry service** (from `backend/node-service`):
   ```
   node server.cjs
   ```
   It runs on http://localhost:3001.

After pulling changes that touch the database, re-run `01_schema.sql` then `02_seed.sql`. This resets the demo data.

## Demo Logins

The seed data creates these accounts. All use the password `courier123`.

| Portal | Email |
|---|---|
| End user | `demo.student@mnsu.edu` (packages 1, 2, 3) |
| End user | `second.student@mnsu.edu` (packages 4, 5) |
| Operator | `demo.operator@mnsu.edu` |
| Courier | `demo.courier@mnsu.edu` |

Signing in as the first student and then the second shows that each person only sees their own packages.

## Pages

| URL | What it is |
|---|---|
| `/operatorMain.html` | Operator dashboard (default page) |
| `/operatorPackageInput.html` | Check in a new package |
| `/courier.html` | Courier dashboard and route queue |
| `/courierRegister.html` | Courier account registration |
| `/courierUpdate.html` | Claim a delivery or update its status |
| `/tracking.html` | End-user dashboard (sign-in required) |
| `/trackingdetail.html` | Package details and receipt sign-off (sign-in required) |
| `/trackingpreferences.html` | Notification and delivery preferences (sign-in required) |

## How Sign-In Works

- Passwords are hashed with PBKDF2 on the server.
- End users receive a signed token (HMAC-SHA256, 7 day lifetime) that React sends as `Authorization: Bearer <token>`.
- The `/api/my/packages` endpoints match each package's recipient email to the signed-in user, so someone else's tracking number returns 404. Preferences return 401 without a token and 403 for another person's id.
- Set `Auth:TokenSecret` in `appsettings.json` to your own long random text before any real deployment.

## API Overview

| Area | Endpoints |
|---|---|
| Health | `GET /api/health` |
| Packages (operator) | `GET/POST /api/packages`, `GET/PUT /api/packages/{barcode}`, `PATCH /api/packages/{barcode}/status` |
| End-user packages | `GET /api/my/packages`, `GET /api/my/packages/{barcode}`, `PATCH /api/my/packages/{barcode}/status` |
| End-user accounts | `POST /api/endusers`, `POST /api/endusers/signin`, `GET /api/endusers/me` |
| Preferences | `GET/PUT /api/preferences/{userId}` |
| Operators | `POST /api/operators`, `POST /api/operators/signin`, `GET /api/operators/{id}` |
| Couriers | `POST /api/couriers`, `POST /api/couriers/signin`, `GET /api/couriers/{id}`, `GET /api/couriers/{id}/deliveries`, `POST /api/couriers/{id}/claims`, `PATCH /api/couriers/{id}/deliveries/{barcode}/status` |
| Courier queue and carts | `GET /api/courier/queue`, `GET /api/courier/carts`, `POST /api/courier/carts/{cartId}/battery-reports` |
| Lookups | `GET /api/buildings`, `GET /api/carts` |
| Node service | `GET /api/telemetry`, `GET /api/alerts`, `POST /api/routes/parse` (port 3001) |

Ready-made requests are in `backend/CampusEco.Api/requests.http` (VS Code REST Client extension).

## Database

Ten tables, created from SQL scripts in `backend/db/` (not EF migrations, so there is one source of truth): `Packages`, `PackageHistory`, `Buildings`, `Carts`, `Preferences`, `Couriers`, `Claims`, `BatteryReports`, `Operators`, `EndUsers`. The local database login (`campuseco` / `campuseco_dev`) is a throwaway development account.

## Project Structure

```
CampusEco/
├── README.md
├── index.html, courier*.html      Vite entry pages
├── package.json, vite.config.js
├── src/
│   ├── App.jsx                    Page routing and the end-user sign-in gate
│   ├── Api/                       fetch helpers (trackingApi, operatorApi, courierApi)
│   ├── components/                Sign-in forms and shared pieces
│   ├── pages/                     Operator, Courier, and Tracking pages
│   └── css/                       Stylesheets (styles, operator, courier, tracking, responsive)
└── backend/
    ├── README.md                  Detailed API and database setup
    ├── db/                        SQL scripts (create, schema, seed)
    ├── CampusEco.Api/             ASP.NET Core Web API (Models, Data, Dtos, Controllers, Services)
    └── node-service/              Node.js telemetry and dispatch service
```

## Team: Girlboss

| Name | Area |
|---|---|
| Caleb Witthuhn | Operator Portal and the C# models |
| Braden Thooft | Courier Portal |
| Sasmit Tomar | End-User Portal and end-user authentication |
| Md Ashik Mollah | Design system and styling, Node.js service |

## Known Limitations

- Operator and courier sign-ins keep only an id in the browser (no token), so they are not hardened the way the end-user sign-in is.
- Delivery receipts are stored in the browser, not the database.
- The cart map is a simulation, not live GPS.
- The Node service does not connect to the database; its cart 3 starts at 18% battery, so it never crosses the 20% alert threshold.

## Project Phases

- [x] **Phase 1:** Static HTML and CSS layout
- [x] **Phase 2:** Client interactivity and responsive design
- [x] **Phase 3:** Server backends and live endpoints (C# API, MySQL, Node.js service, React front end, end-user authentication)

## Git Workflow

- Each person works mainly in their own portal to avoid merge conflicts.
- Commit under your own name, in small chunks, as you go.
- Pull before pushing if you touched a shared file.

## License

Coursework for CIS 483/583, Fall 2026. Not licensed for reuse outside the course.
