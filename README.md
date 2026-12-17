# Hush

Hush is being developed as a student-focused social platform. The web app now uses Next.js App Router, React, TypeScript, Tailwind CSS, and Supabase SSR. Existing social screens are temporarily mounted inside a client-side router while routes and data access are ported into App Router. Supabase credentials and a project are not present in this workspace, so live auth and social data are not yet available here.

## Run locally

```sh
npm install
npm run dev
```

Copy `.env.example` to `.env.local`, then set the Supabase project URL, publishable key, and local site URL before testing auth. Apply the migration in `supabase/migrations/` first. The app deliberately gates `/app` when Supabase is not configured; the public landing page remains available.

Quality checks:

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

## Frontend structure

- `src/legacy-pages/` contains existing dashboard, discovery, journal, and inbox screens being ported in route slices.
- `src/components/` contains shared navigation, entry, mood, loading, empty-state, and disclosure components.
- `src/domain/` defines journal types, mood values, and date/sort helpers.
- `src/data/` contains the `JournalRepository` contract and the local browser-storage implementation.
- `src/contexts/` loads journal state and exposes typed operations and user-visible loading/error/success states.
- `src/styles.css` contains the responsive light/dim design system and component styles.

## Data and API boundary

The legacy journal screens use `LocalJournalRepository`, which stores entries, mood check-ins, and preferences in this browser's `localStorage`. This is demo persistence only: it is not encrypted, access-controlled, or safe for sensitive reflections. The app preserves entries from the previous `hushJournalDemo` key by migrating them into the versioned `hush:journal:v1` format; the old key is not removed during migration. Social screens still use sample data until each feature is migrated to Supabase.

The UI uses the `JournalRepository` interface rather than assuming API routes. To connect a real service, implement that interface using API contracts supplied by the backend, then inject the implementation into `JournalProvider`. The service will need authenticated journal-entry CRUD, mood-check-in and profile-preference persistence, and clear retention/deletion semantics. No endpoints, authentication model, or security guarantees are invented here.

## Backend foundation

The target data model, ER diagram, platform boundaries, security invariants, and phased plan are in [docs/architecture.md](docs/architecture.md). The initial PostgreSQL migration and Supabase setup/security notes are in [supabase/](supabase/README.md). Start from `.env.example` for local configuration; never put a service-role key in a `NEXT_PUBLIC_` variable.
The verification plan and security acceptance matrix are in [docs/testing.md](docs/testing.md).
The current auth and feed request contracts are in [docs/api.md](docs/api.md).

The legacy `server/index.mjs` and `hush.html` are prototype code. They use JSON-file persistence and must not be deployed or treated as secure authentication. In particular, do not send session tokens in URLs. Supabase Auth replaces this prototype as the production identity system.

### Current phase status

- Phase 1 foundation: relational schema, RLS baseline, anonymous-author separation, architecture and setup docs.
- Phase 2 underway: Next App Router shell, HttpOnly Supabase SSR cookies/proxy, email/password signup, verification callback, sign-in, password reset, server-side `/app` auth gate, and a safe cursor-based public feed RPC/page.
- Platform foundation: installable web manifest, standalone metadata, generated iOS/Android icons, a public offline page, and an iPhone Safari installation guide at `/install`.
- Implemented in source but awaiting a configured Supabase project: public/following/saved/community feeds, communities, rooms, community polls, post media, story privacy/views/reactions, and private-bucket uploads. Migrations have not been applied or live-tested in this workspace.
- Implemented in source but awaiting a configured Supabase project: report intake, staff moderation queue, audited content removal, and media cleanup alongside the shared social features. See [staff setup](docs/admin-setup.md).
- Not implemented yet: profile suspension/user management, avatar UI, media scanning/transcoding and thumbnails, scheduled cleanup deployment, account deletion, broader notifications, full PWA device validation, Capacitor Android packaging, and APK signing/release automation.
