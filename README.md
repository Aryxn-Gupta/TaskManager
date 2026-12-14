# Task Manager

A full-stack Task Management web application built with **Node.js**, **Express 5**, **Prisma ORM**, **PostgreSQL**, **JWT authentication**, and a modular **HTML/CSS/JavaScript** frontend.

---

## 1. Project Overview

**Task Manager** enables teams and individuals to register accounts, authenticate securely, create and assign tasks with priorities and deadlines, filter/search/paginate tasks, track completion, and automatically flag overdue tasks via a background cron job.

## 2. Problem Statement

Teams need a lightweight, structured system to track work items (`Bug`, `Feature`, `Improvement`) across priorities and deadlines without heavy setup overhead—while still enforcing secure authentication, input validation, and automatic overdue tracking.

## 3. Key Features

- **User Authentication:** Registration and login using `bcrypt` password hashing and stateless JWT tokens.
- **Task Lifecycle Management:** Create, list, assign, complete, and delete tasks.
- **Rich Querying:** Filter by `status` (`Pending`, `Completed`, `Overdue`), `priority` (`Low`, `Medium`, `High`), `type` (`Bug`, `Improvement`, `Feature`), and `startDate`/`endDate` range; search by keyword; sort and paginate results.
- **Automated Overdue Detection:** Background `node-cron` job checks every minute for `Pending` tasks past their `endDate` and marks them `Overdue`.
- **XSS & Data Protection:** Frontend escapes dynamic content before DOM rendering; backend restricts user projections to `{ id, name }` so password hashes and emails are never leaked.
- **Unified Serving:** Express serves both the REST API and the static frontend on a single port.

## 4. Technology Stack

| Layer | Technology |
| --- | --- |
| **Runtime** | Node.js (ES Modules) |
| **Backend Framework** | Express 5 (`express`) |
| **Database & ORM** | PostgreSQL + Prisma (`@prisma/client`, `prisma`) |
| **Authentication** | JSON Web Tokens (`jsonwebtoken`) + `bcrypt` |
| **Background Jobs** | `node-cron` |
| **Frontend** | HTML5, CSS3, Modular Vanilla JavaScript (ES Modules) |
| **Testing** | Node.js built-in test runner (`node --test`) |

## 5. Architecture Overview

```mermaid
flowchart LR
    Client["Browser (frontend/)"] -->|REST + Bearer JWT| App["Express App (backend/src/app.js)"]
    App -->|Static Assets| Client
    App -->|/api/auth| AuthRoutes["authRoutes.js"]
    App -->|/api/tasks| AuthMW["authMiddleware.js"]
    AuthMW --> TaskRoutes["taskRoutes.js"]
    AuthRoutes --> AuthCtrl["authController.js"]
    TaskRoutes --> TaskCtrl["taskController.js"]
    AuthCtrl --> Prisma["PrismaClient"]
    TaskCtrl --> Prisma
    Cron["taskStatusCron.js"] --> Prisma
    Prisma --> DB[("PostgreSQL")]
```

For deeper architectural details, see [docs/architecture.md](docs/architecture.md).

## 6. Complete Folder Structure

```text
taskmanager/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.js
│   │   │   └── prismaClient.js
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   └── taskController.js
│   │   ├── cron/
│   │   │   └── taskStatusCron.js
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js
│   │   │   └── errorMiddleware.js
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   └── taskRoutes.js
│   │   ├── utils/
│   │   │   └── validators.js
│   │   └── app.js
│   ├── tests/
│   │   ├── api.test.js
│   │   ├── env.test.js
│   │   └── validators.test.js
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   ├── prisma.config.ts
│   └── server.js
├── docs/
│   ├── api.md
│   ├── architecture.md
│   ├── database.md
│   └── setup.md
├── frontend/
│   ├── assets/
│   │   ├── css/
│   │   │   ├── auth.css
│   │   │   └── dashboard.css
│   │   └── js/
│   │       ├── api.js
│   │       ├── auth.js
│   │       └── dashboard.js
│   ├── dashboard.html
│   └── index.html
├── .gitignore
├── LICENSE
└── README.md
```

## 7. How the Project Works

1. **Startup:** `backend/server.js` validates environment variables via `loadEnv()`, initializes the Express app (`createApp()`), and starts the overdue task cron job when `ENABLE_OVERDUE_CRON` is enabled.
2. **Frontend Workflow:**
   - Users open `/` (`frontend/index.html`) to register or log in.
   - Upon login, the JWT token is stored in `localStorage` and the user is redirected to `dashboard.html`.
   - On `dashboard.html`, `dashboard.js` fetches `/api/auth/users` for the assignment dropdown and `/api/tasks` with active filters and pagination.
   - Any `401 Unauthorized` response clears the token and redirects back to `index.html`.
3. **Backend Workflow:**
   - Public auth endpoints (`/api/auth/register`, `/api/auth/login`) validate input, hash/verify passwords with `bcrypt`, and issue JWTs.
   - Protected routes (`/api/auth/users`, `/api/tasks/*`) pass through `authMiddleware`, which verifies the Bearer token and attaches `req.user`.
   - Controllers validate parameters, query PostgreSQL via Prisma, and forward unexpected errors to centralized `errorHandler` middleware.

## 8. Authentication Flow

```mermaid
sequenceDiagram
    participant U as Browser
    participant A as /api/auth
    participant M as authMiddleware
    participant T as /api/tasks

    U->>A: POST /api/auth/login (email, password)
    A-->>U: 200 OK { token }
    U->>U: Save token in localStorage
    U->>T: GET /api/tasks (Authorization: Bearer token)
    T->>M: Verify JWT
    M-->>T: Attach req.user = { id }
    T-->>U: 200 OK { total, page, totalPages, tasks }
```

## 9. Database Architecture

PostgreSQL + Prisma models (`User` and `Task`) with `assignedTasks` and `completedTasks` relations. See [docs/database.md](docs/database.md) for the full ERD and migration details.

## 10. API Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server health check |
| `POST` | `/api/auth/register` | Public | Register a new user |
| `POST` | `/api/auth/login` | Public | Log in and receive JWT |
| `GET` | `/api/auth/users` | Bearer | List user `id` and `name` |
| `POST` | `/api/tasks` | Bearer | Create a new task |
| `GET` | `/api/tasks` | Bearer | Filter, search, sort & paginate tasks |
| `PUT` | `/api/tasks/:id` | Bearer | Mark task as `Completed` |
| `DELETE` | `/api/tasks/:id` | Bearer | Delete a task |

Full request/response schemas are documented in [docs/api.md](docs/api.md).

## 11. Environment Variables

Configure these in `backend/.env` (see [backend/.env.example](backend/.env.example)):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | HTTP server port |
| `CORS_ORIGIN` | No | `*` | Allowed CORS origin |
| `ENABLE_OVERDUE_CRON` | No | `"true"` | Toggle overdue cron job |
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string |
| `JWT_SECRET` | **Yes** | — | Secret key for signing JWTs |
| `JWT_EXPIRES_IN` | No | `"1d"` | JWT expiration duration |

## 12. Prerequisites

- **Node.js** v18+
- **PostgreSQL** (local or remote instance)

## 13. Installation & Local Setup

```bash
# 1. Clone the repository
git clone <your-repo-url>
cd taskmanager

# 2. Install backend dependencies
cd backend
npm install

# 3. Configure environment variables
cp .env.example .env
# Edit .env with your PostgreSQL DATABASE_URL and JWT_SECRET

# 4. Run database migrations & generate Prisma client
npm run prisma:migrate
npm run prisma:generate
```

## 14. Running Frontend and Backend

Express serves both the REST API and the static frontend from `http://localhost:5000`:

```bash
cd backend

# Development mode (with nodemon)
npm run dev

# Production mode
npm start
```

Open `http://localhost:5000` in your browser. (See [docs/setup.md](docs/setup.md) for additional details.)

## 15. Testing & Linting Instructions

```bash
cd backend

# Syntax check all backend source files
npm run lint

# Run unit and API integration tests (requires a separate *_test database in DATABASE_URL)
npm test

# Check Prisma migration status
npm run prisma:status
```

> **Important:** `tests/api.test.js` deletes all rows before each test and refuses to run unless the `DATABASE_URL` database name contains `"test"` (e.g. `taskmanager_test`).

## 16. Known Limits

- Role-based access control (Admin vs. Member) is not implemented; visibility and permissions are scoped per task creator (`createdById`) and assignee (`assignedToId`).
- Tasks do not currently support full field editing after creation (`PUT /api/tasks/:id` only marks completion).
- No `Dockerfile` or `docker-compose.yml` is included; the app runs directly with Node.js and PostgreSQL.

## 17. Future Improvements

- Add role-based access control (e.g., Admin vs. Member permissions).
- Add task editing (`PATCH /api/tasks/:id`) and task detail modal in the UI.
- Add end-to-end browser tests and Docker Compose setup for one-command local PostgreSQL + app startup.

## 18. Contribution Guidelines

1. Fork the repository and create a feature branch (`git checkout -b feature/your-feature`).
2. Keep changes focused and ensure `npm run lint` and `npm test` pass inside `backend/`.
3. Never commit `.env` files or real credentials.
4. Open a pull request describing your changes.

## 19. License

This project is licensed under the [MIT License](LICENSE).
