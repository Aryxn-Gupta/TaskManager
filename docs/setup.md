# Local Setup Guide

## Prerequisites

- **Node.js** v18 or higher
- **PostgreSQL** running locally or accessible via connection string

## Step-by-Step Setup

1. **Install dependencies**
   ```bash
   cd backend
   npm install
   ```

2. **Create environment file**
   ```bash
   cp .env.example .env
   ```
   Update `DATABASE_URL` and `JWT_SECRET` in `backend/.env`.

3. **Apply Prisma migrations & generate client**
   ```bash
   npm run prisma:migrate
   npm run prisma:generate
   ```

4. **Start the server**
   ```bash
   # Development mode (auto-reloads with nodemon)
   npm run dev

   # Production mode
   npm start
   ```

5. **Open the application**
   Navigate to `http://localhost:5000` in your browser.

## Verification Commands

```bash
cd backend
npm run lint
npm test
npm run prisma:status
```
