# Company Platform (MVP)

Monorepo with:
- apps/server: Express + TypeScript + Prisma (SQLite)
- apps/web: Vite + React + TS with i18n (AR/EN), dark mode

## Prerequisites
- Node.js 18+ (tested on 22)

## Setup

1. Install root deps:
```bash
npm install
```

2. Install workspace deps:
```bash
npm --workspace apps/server install
npm --workspace apps/web install
```

3. Initialize database and generate Prisma client:
```bash
npm --workspace apps/server run prisma:generate
npm --workspace apps/server run prisma:migrate
```

4. Run backend (port 4001 used below):
```bash
PORT=4001 npm --workspace apps/server run build && node apps/server/dist/index.js
```

5. Run frontend (configured to reach backend on 4001):
```bash
cd apps/web
VITE_PORT=5174 npm run dev
```
Visit http://localhost:5174

Alternatively, build the web app:
```bash
npm --workspace apps/web run build
npm --workspace apps/web run preview
```

## Environment
- Server env: `apps/server/.env`
```
DATABASE_URL="file:./dev.db"
JWT_SECRET="dev-secret"
CLIENT_ORIGIN="http://localhost:5174"
SMTP_URL="" # optional SMTP connection string
```
- Web env: `apps/web/.env`
```
VITE_API_URL=http://localhost:4001
VITE_PORT=5174
```

## Features
- Registration with name/email → JWT
- Dashboard: greeting, language toggle (AR/EN), dark mode toggle, logout
- Projects list and creation
- Wizard: company type, departments, employees
- Auto email (console in dev) with link to generated site
- Generated site view per project with departments and employees
- Simple analytics endpoint: top performers
- Security: helmet, CORS, rate limiting, zod input validation, JWT auth

## Notes
- SQLite file at `apps/server/prisma/dev.db`
- If using real email, set `SMTP_URL` (e.g. SMTP or nodemailer transport URL)
