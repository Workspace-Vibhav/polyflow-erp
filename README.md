# PolyFlow ERP

Manufacturing ERP for polypropylene production planning, machine execution, sales, procurement, inventory, warehouse racks, and executive reporting.

## Requirements

- Node.js 20 or newer
- npm

## Setup

```bash
npm install
cp .env.example .env
npm run db:generate
npm run db:push
npm run db:seed
npm run build
npm run start
```

The application starts at `http://localhost:3000`.

For a first local or test installation, the seed command creates:

- Email: `admin@polyflow.local`
- Password: `demo123`

Change the demo credentials and `SESSION_SECRET` before production use.

## Development

```bash
npm run dev
```

## Validation

```bash
npm run typecheck
npm run build
```

## Main modules

- Executive dashboard with production, sales, data-ready, and credit aging analytics
- Seven-day machine status history and monthly target attainment
- Sales and production planning
- Production execution and machine monitoring
- MRP and procurement
- RM, WIP, and FG inventory aging
- Rack-wise warehouse visualization with exact slot assignment
- Reports, integrations, email outbox, and audit history

The repository intentionally excludes dependencies, build output, local environment secrets, logs, and the local SQLite database.
