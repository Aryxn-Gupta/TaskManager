# Architecture Overview

## High-Level Design

The application follows a decoupled client-server architecture where Express serves both the REST API (`/api/*`) and the static frontend (`/`).

```mermaid
flowchart LR
    Browser["Browser (HTML/CSS/JS)"] -->|HTTP / JSON + JWT| Express["Express 5 App (app.js)"]
    Express -->|Static Files| Frontend["frontend/"]
    Express -->|/api/auth| AuthRoutes["authRoutes.js"]
    Express -->|/api/tasks| AuthMW["authMiddleware.js"]
    AuthMW --> TaskRoutes["taskRoutes.js"]
    AuthRoutes --> AuthCtrl["authController.js"]
    TaskRoutes --> TaskCtrl["taskController.js"]
    AuthCtrl --> Prisma["PrismaClient"]
    TaskCtrl --> Prisma
    Cron["taskStatusCron.js (node-cron)"] --> Prisma
    Prisma --> Postgres[("PostgreSQL")]
```

## Backend Layering

- **`server.js`**: Entry point. Validates environment configuration, builds the Express app via `createApp()`, optionally starts the overdue cron job, and binds the HTTP port.
- **`src/app.js`**: Configures CORS, JSON parsing, `/api/health`, `/api/auth`, `/api/tasks`, 404 fallback, static frontend serving, and centralized error handling.
- **`src/config/`**:
  - `env.js`: Loads `.env` and validates required variables (`DATABASE_URL`, `JWT_SECRET`, `PORT`).
  - `prismaClient.js`: Exports the shared `PrismaClient` singleton.
- **`src/routes/`**: Maps HTTP endpoints to middleware and controllers.
- **`src/controllers/`**: Handles request validation, business rules, Prisma queries, and HTTP responses.
- **`src/middleware/`**:
  - `authMiddleware.js`: Verifies `Authorization: Bearer <token>` and attaches `req.user`.
  - `errorMiddleware.js`: Provides `notFoundHandler` and `errorHandler`.
- **`src/utils/validators.js`**: Shared input validation and sanitization helpers.
- **`src/cron/taskStatusCron.js`**: Scheduled job running every minute to mark `Pending` tasks past `endDate` as `Overdue`.

## Frontend Organization

- **`frontend/index.html`**: Login & registration view (`assets/css/auth.css`, `assets/js/auth.js`).
- **`frontend/dashboard.html`**: Task management dashboard (`assets/css/dashboard.css`, `assets/js/dashboard.js`).
- **`frontend/assets/js/api.js`**: Centralizes API base URL resolution, token storage (`localStorage`), auth headers, and HTML escaping (`escapeHtml`) to prevent XSS.
