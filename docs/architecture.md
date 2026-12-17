# Hush architecture

## Current repository assessment

The existing product began as a React 19 + TypeScript + Vite application. The current work adds a Next.js App Router shell and Supabase SSR auth boundary while reusing the React screens temporarily. Social content is still sample data and journal/settings data are browser-local. `server/index.mjs` is a JSON-file prototype with insecure query-string sessions and is not suitable for deployment. This plan does not treat either as production persistence.

## Target architecture

The Next.js App Router migration is underway. The old screens run temporarily under a client-only shell, while auth routes and session refresh use Next server actions and `proxy.ts`. Port route groups and data access out of the legacy React Router shell in small slices, then remove Vite and React Router. Do not make the existing JSON prototype or a browser-persisted bearer token the production session layer. Keep one product and one shared Supabase backend during this transition.

```mermaid
flowchart LR
  Web[Responsive web / iPhone PWA] -->|Supabase Auth session| DB[(Supabase PostgreSQL + RLS)]
  Android[Capacitor Android shell] -->|same APIs and identity| DB
  Web -->|authorized upload| Storage[Media provider adapter]
  Android -->|authorized upload| Storage
  Storage --> DB
  DB --> Edge[Trusted server functions]
  Edge --> Mail[Email / notification providers]
  Edge --> Storage
  Admin[Admin tools] -->|server-side role check + audit| DB
```

All clients share Supabase Auth, PostgreSQL, and storage. The browser build exposes only the publishable key. User session cookies are HttpOnly and SameSite=Lax, and Secure in production; auth forms and feed access use Next server actions/routes. Service credentials remain in server functions. Sensitive workflows (moderation, account deletion, provider webhooks, signed upload authorization) run server-side. PostgreSQL RLS is the authorization boundary for direct client access.

## Data model

The initial migration establishes the relational model for profiles, colleges, settings, social graph, posts/media, comments, communities, stories, polls, notifications, rooms, reports, blocks, and moderation audit. Object bytes stay in storage; `media` stores metadata and object keys. Anonymous posts use a private author mapping that is not readable to ordinary clients. Public feed reads must go through a narrowly scoped RPC that returns no author ID for anonymous content; direct table reads are restricted accordingly.

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : owns
  COLLEGES ||--o{ PROFILES : affiliates
  PROFILES ||--o{ POSTS : authors
  POSTS ||--o{ MEDIA : contains
  POSTS ||--o{ COMMENTS : receives
  PROFILES ||--o{ COMMENTS : writes
  PROFILES ||--o{ FOLLOWS : follows
  PROFILES ||--o{ BOOKMARKS : saves
  PROFILES ||--o{ LIKES : gives
  COMMUNITIES ||--o{ COMMUNITY_MEMBERS : includes
  PROFILES ||--o{ COMMUNITY_MEMBERS : joins
  COMMUNITIES ||--o{ POSTS : hosts
  PROFILES ||--o{ STORIES : shares
  PROFILES ||--o{ NOTIFICATIONS : receives
  PROFILES ||--o{ REPORTS : files
  PROFILES ||--o{ BLOCKS : blocks
  POSTS ||--o{ REPORTS : reported
  AUTH_USERS ||--|| USER_SETTINGS : configures
```

## Phased implementation

1. **Core backend (current foundation):** schema, constraints, indexes, RLS, anonymous identity boundary, setup and environment documentation.
2. **Social engine:** connect auth/profile screens, implement feed and post interactions with cursor pagination, upload authorization, and storage adapter.
3. **Communities:** moderation roles, polls, stories with expiry, room listings, anonymous post RPCs.
4. **Operations:** notifications, admin functions, audit workflows, rate limiting and observability.
5. **Clients:** the initial Next App Router shell and iPhone PWA install surface are in place. Feed posts and stories now support private-bucket media uploads and short-lived read URLs. Continue porting screens and wiring the responsive web app, then build the Capacitor Android shell.
6. **Release:** automated security/functional checks, deployment guides, signed Android build, iPhone installation instructions.

## Security invariants

- `auth.users` is the identity source. Never accept a client-supplied author ID as authority.
- User-editable profile columns contain no admin role. Privileged roles come from trusted server-managed claims and are audited.
- Anonymous author linkage lives in a separate table with no client policies. Moderation access is server-only.
- Do not select anonymous posts directly from `posts` in a client feed. `get_public_feed()` is the reviewed, cursor-based projection; review any new field before exposing it.
- RLS is enabled for every user-data table. The private media bucket permits path-bound signed uploads and signed reads; metadata writes happen through constrained database functions.
- Use opaque object keys, MIME/size checks, signed or authenticated upload flows, and deletion cleanup. Never put file bytes in PostgreSQL.

## Environment separation

Use separate Supabase projects for local, staging, and production. Keep each environment's project URL and publishable key in its own local environment file; keep service-role keys only in the secret store for server functions. Do not reuse production data in development.

## Current limitations

Supabase migrations and storage policies are not live-verified because this workspace has no configured project or CLI. Story expiry cleanup has a protected server route but no deployed schedule. Avatar UI, media scanning/transcoding and thumbnails, abandoned-upload/account-deletion cleanup, admin operations, full PWA validation, Capacitor packaging, and APK signing remain future work.
