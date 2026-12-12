# API Reference

Base URL: `http://localhost:5000/api`

All protected endpoints require the header:

```http
Authorization: Bearer <jwt_token>
```

---

## Health

### `GET /api/health`
Returns server health status.

- **Auth:** Public
- **Response (`200`):**
  ```json
  { "status": "ok", "message": "Backend Running" }
  ```

---

## Authentication (`/api/auth`)

### `POST /api/auth/register`
Registers a new user account.

- **Auth:** Public
- **Body:**
  ```json
  {
    "name": "Aryan Gupta",
    "email": "aryan@example.com",
    "password": "secret"
  }
  ```
- **Responses:**
  - `201`: `{ "message": "User registered successfully" }`
  - `400`: Missing fields, invalid email, or password shorter than 4 characters
  - `409`: `{ "message": "Email already exists" }`

### `POST /api/auth/login`
Authenticates an existing user and returns a JWT token.

- **Auth:** Public
- **Body:**
  ```json
  {
    "email": "aryan@example.com",
    "password": "secret"
  }
  ```
- **Responses:**
  - `200`: `{ "token": "<jwt_token>" }`
  - `400`: Missing email or password
  - `401`: `{ "message": "Invalid email or password" }`

### `GET /api/auth/users`
Returns a list of registered users (`id` and `name` only) for task assignment.

- **Auth:** Required (`Bearer` token)
- **Response (`200`):**
  ```json
  [
    { "id": 1, "name": "Aryan Gupta" }
  ]
  ```

---

## Tasks (`/api/tasks`)

All `/api/tasks` endpoints require a valid JWT token.

### `POST /api/tasks`
Creates a new task.

- **Body:**
  ```json
  {
    "title": "Fix login bug",
    "description": "Handle empty password validation",
    "type": "Bug",
    "priority": "High",
    "startDate": "2026-12-12",
    "endDate": "2026-12-15",
    "assignedToId": 1
  }
  ```
- **Allowed `type`:** `Bug`, `Improvement`, `Feature`
- **Allowed `priority`:** `Low`, `Medium`, `High`
- **Responses:**
  - `201`: Created task object (with `assignedTo` and `completedBy` `{ id, name }`)
  - `400`: Validation error

### `GET /api/tasks`
Lists tasks with filtering, search, sorting, and pagination.

- **Query Parameters:**
  - `status`: `Pending` | `Completed` | `Overdue`
  - `priority`: `Low` | `Medium` | `High`
  - `type`: `Bug` | `Improvement` | `Feature`
  - `search`: Case-insensitive substring match on `title` or `description`
  - `startDate`, `endDate`: ISO date range applied to `Task.startDate`
  - `sortBy`: `createdAt` (default), `priority`, `status`, `startDate`, `endDate`
  - `order`: `desc` (default) | `asc`
  - `page`: Page number (default `1`)
  - `limit`: Page size (default `5`, max `100`)
- **Response (`200`):**
  ```json
  {
    "total": 12,
    "page": 1,
    "totalPages": 3,
    "tasks": []
  }
  ```

### `PUT /api/tasks/:id`
Marks a task as `Completed` and records `completedAt` and `completedById` from the authenticated user.

- **Responses:**
  - `200`: Updated task object
  - `400`: Invalid task ID
  - `404`: Task not found

### `DELETE /api/tasks/:id`
Deletes a task by ID.

- **Responses:**
  - `200`: `{ "message": "Deleted" }`
  - `400`: Invalid task ID
  - `404`: Task not found
