# Project Context
<!-- Updated by self-learning skill -->
<!-- Last updated: 2026-08-06 -->

## Purpose
PolyFlow ERP is a manufacturing ERP for polypropylene production planning, machine execution, sales, procurement, inventory, warehouse racks, and executive reporting.

## Tech Stack
- Language: TypeScript
- Framework: Next.js 16 App Router with React 19
- Database: SQLite via Prisma 6.x
- Styling: Tailwind CSS with PostCSS
- Validation/auth: Zod, bcryptjs, HMAC-signed cookie sessions
- Testing: No test script currently defined

## Architecture
The application uses `app/` route segments and API route handlers, shared UI in `components/`, server/data helpers in `lib/`, and Prisma schema/seed files in `prisma/`.

## Key Dependencies
Prisma Client, Next.js, React, Tailwind CSS, lucide-react, pdf-lib, fflate, zod, bcryptjs.
