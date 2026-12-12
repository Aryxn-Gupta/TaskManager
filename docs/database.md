# Database Architecture

The application uses **PostgreSQL** managed through **Prisma ORM** ([backend/prisma/schema.prisma](../backend/prisma/schema.prisma)).

## Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Task : "assignedTasks (assignedToId)"
    User ||--o{ Task : "completedTasks (completedById)"

    User {
        Int id PK
        String name
        String email UK
        String password
        DateTime createdAt
    }

    Task {
        Int id PK
        String title
        String description
        String type
        String priority
        String status
        DateTime startDate
        DateTime endDate
        DateTime completedAt
        Int assignedToId FK
        Int completedById FK
        DateTime createdAt
    }
```

## Migrations

Existing Prisma migrations in `backend/prisma/migrations/`:
1. `20260228185024_init` — Initial schema setup.
2. `20260228190756_final_update` — Task fields and user relations update.

## Security Notes

- Passwords are stored as `bcrypt` hashes (10 salt rounds).
- API queries select only `{ id, name }` for related `User` records so `password` and `email` are never exposed in task responses.
