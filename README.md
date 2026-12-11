# Leader Marketing Portal

Centralized marketing asset library for every Leader vertical: Edutech, Simulation, Dermatology, Medical Division and Life Sciences.
Vertical marketing owners upload and organize brochures, datasheets, images, videos and decks; everyone else in the company finds and downloads the approved versions.

## Stack

| Layer | Choice |
|---|---|
| App | Next.js 16 (App Router), TypeScript, Tailwind v4: `web/` |
| Database + auth + files | Supabase: project `qccywbynzzurlahynvea` (ap-south-1) |
| Permissions | Postgres row-level security (`supabase/migrations/0002_*`) |
| Hosting (planned) | Vercel |

## Roles

| | View approved | Upload/edit | Approve/archive | Trash | Restore / delete forever | Manage members |
|---|---|---|---|---|---|---|
| Viewer (any company account) | ✓ | | | | | |
| Contributor | ✓ + drafts | ✓ | | ✓ | | |
| Owner | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Admin | all verticals | | | | | |

Sign-up is restricted to `leaderedutech.com`, `leaderlifesciences.com`, `leaderhealthcaregroup.com` (table `allowed_domains`).

## Run locally

```bash
cd web
cp .env.example .env.local
npm install
npm run dev          # http://localhost:3000
```

## Layout

```
supabase/migrations/   schema, RLS + storage policies, trash/restore RPCs (applied in order)
supabase/tests/        role/permission test suite (run as service role in the SQL editor)
web/src/proxy.ts       session refresh + redirect to /login (Next 16 "proxy" = old middleware)
web/src/lib/session.ts per-request user, profile, vertical roles
web/src/lib/upload.ts  browser → storage upload, then registers an asset version
web/src/app/(app)/     home, vertical, upload, asset detail, search, members, trash
```

## How uploads work

1. Browser inserts the asset row (draft).
2. Browser uploads the file straight to the private `assets` bucket at `{vertical_id}/{asset_id}/{uuid}-{file}`.
3. Browser inserts an `asset_versions` row; a trigger numbers it and makes it current.
4. Downloads go through `/api/download/{versionId}`, which issues a 60-second signed URL.

Every step runs as the signed-in user, so RLS and storage policies decide what's allowed.

## Prototype limits

- 50 MB per file (Supabase free tier). Move storage to Cloudflare R2 or upgrade for large videos.
- Built-in auth email sender is heavily rate-limited: configure custom SMTP before rollout.
