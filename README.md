# Hush

A calm, responsive journaling frontend built with React, TypeScript, Vite, and React Router.

## Run locally

```sh
npm install
npm run dev
```

Quality checks:

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

## Frontend structure

- `src/pages/` contains the landing, dashboard, journal history, entry editor/detail, and settings screens.
- `src/components/` contains shared navigation, entry, mood, loading, empty-state, and disclosure components.
- `src/domain/` defines journal types, mood values, and date/sort helpers.
- `src/data/` contains the `JournalRepository` contract and the local browser-storage implementation.
- `src/contexts/` loads journal state and exposes typed operations and user-visible loading/error/success states.
- `src/styles.css` contains the responsive light/dim design system and component styles.

## Data and API boundary

There is no backend or API in this repository. The frontend uses `LocalJournalRepository`, which stores entries, mood check-ins, and preferences in this browser's `localStorage`. This is demo persistence only: it is not encrypted, access-controlled, or safe for sensitive reflections. The app preserves entries from the previous `hushJournalDemo` key by migrating them into the versioned `hush:journal:v1` format; the old key is not removed during migration.

The UI uses the `JournalRepository` interface rather than assuming API routes. To connect a real service, implement that interface using API contracts supplied by the backend, then inject the implementation into `JournalProvider`. The service will need authenticated journal-entry CRUD, mood-check-in and profile-preference persistence, and clear retention/deletion semantics. No endpoints, authentication model, or security guarantees are invented here.
