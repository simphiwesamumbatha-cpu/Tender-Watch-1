# Workspace

## Overview

TenderWatch — SA Government Tender Aggregator & Alert System for Ninno Entertainment (Pty) Ltd. Built as a pnpm workspace monorepo using TypeScript.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + TailwindCSS + TanStack Table
- **Email**: Resend API
- **Scheduling**: node-cron (6-hour tender poll, daily digest at 07:00 SAST)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server (port 8080)
│   └── tenderwatch/        # React + Vite frontend (previewPath: /)
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml     # pnpm workspace config
├── tsconfig.base.json      # Shared TS options
├── tsconfig.json           # Root TS project references
└── package.json            # Root package
```

## Database Schema

### tenders
- `id` (uuid, PK)
- `tender_number` (text, unique) — official SCM/tender reference
- `title` (text)
- `issuing_authority` (text)
- `source_url` (text)
- `published_at` (timestamptz)
- `closing_at` (timestamptz)
- `raw_json` (jsonb) — original API response
- `keywords_matched` (text[]) — which keywords triggered this result
- `status` (enum: new, reviewing, bidding, submitted, won, lost, not_bidding)
- `created_at`, `updated_at` (timestamptz)

### keyword_sets
- `id` (uuid, PK)
- `name` (text)
- `keywords` (text[])
- `active` (boolean)
- `created_at` (timestamptz)

### alert_log
- `id` (uuid, PK)
- `tender_id` (uuid, FK → tenders.id)
- `channel` (text)
- `sent_at` (timestamptz)
- `delivery_status` (text)

## API Endpoints

All mounted at `/api`:
- `GET /api/healthz` — health check
- `GET /api/tenders` — list tenders (filter by status, search, issuingAuthority, dateFrom, dateTo; sort; paginate)
- `PATCH /api/tenders/:id` — update tender status
- `GET /api/tenders/export` — CSV export
- `GET /api/keywords` — list keyword sets
- `POST /api/keywords` — create keyword set
- `PATCH /api/keywords/:id` — update keyword set
- `DELETE /api/keywords/:id` — delete keyword set
- `POST /api/poll` — manually trigger tender poll

## Branding

- Company: Ninno Entertainment (Pty) Ltd
- Colors: #CC0000 (red), #0a0a0a (black), #C9A84C (gold), #FFFFFF (white)
- Dark theme

## Cron Jobs

- Every 6 hours: Poll eTender OCDS API for new tenders matching active keywords
- Daily at 05:00 UTC (07:00 SAST): Send digest email of active tenders

## Environment Variables

- `DATABASE_URL` — PostgreSQL connection string (auto-provisioned by Replit)
- `RESEND_API_KEY` — Resend API key for email alerts (optional)
- `ALERT_FROM_EMAIL` — From address for alert emails (defaults to Resend onboarding)
- `ALERT_TO_EMAIL` — Recipient email address for alerts

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

- **Always typecheck from the root** — run `pnpm run typecheck`
- **`emitDeclarationOnly`** — only `.d.ts` files during typecheck
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)
Express 5 API server with tender CRUD, keyword management, polling, and email alerts.
- Entry: `src/index.ts` — reads `PORT`, starts Express, starts cron jobs
- Routes: `src/routes/` — health, tenders, keywords, polling
- Lib: `src/lib/` — poller (OCDS API), email (Resend), cron scheduling
- Depends on: `@workspace/db`, `@workspace/api-zod`, `node-cron`, `resend`

### `artifacts/tenderwatch` (`@workspace/tenderwatch`)
React + Vite frontend with TanStack Table dashboard and keyword settings.
- Pages: Dashboard (home), Settings
- Uses: `@workspace/api-client-react` for API hooks

### `lib/db` (`@workspace/db`)
Drizzle ORM schema: tenders, keyword_sets, alert_log tables.

### `lib/api-spec` (`@workspace/api-spec`)
OpenAPI 3.1 spec + Orval codegen. Run: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-zod` (`@workspace/api-zod`)
Generated Zod schemas from OpenAPI spec.

### `lib/api-client-react` (`@workspace/api-client-react`)
Generated React Query hooks from OpenAPI spec.

### `scripts` (`@workspace/scripts`)
Utility scripts. Run via `pnpm --filter @workspace/scripts run <script>`.
