# Supabase setup

1. Create separate Supabase projects for development, staging, and production.
2. Apply the timestamped migrations in order to a fresh project using the Supabase CLI (`supabase db push`) or the SQL editor for a one-off development project.
3. Enable email/password authentication and email confirmation in Supabase Auth. Configure redirect URLs for each environment.
4. Add the project's URL and publishable key to a local `.env.local` based on `.env.example`. Keep the service-role key exclusively in server-side secrets.
5. Seed colleges and communities through a reviewed server-side/admin process. The client receives read-only access to active colleges and public communities.

## Important access boundaries

- Profile and settings rows are keyed to `auth.users` and protected by RLS.
- Anonymous author linkage, reports, and moderation audit tables have no ordinary client grant. Sensitive operations must use a trusted server workflow and record moderation actions.
- Posts are deliberately owner-readable directly. Do not build a client feed by selecting `posts`: that would reveal author IDs for anonymous posts. Add a reviewed RPC that checks visibility and projects safe fields before enabling feed reads.
- `get_public_feed()` is the reviewed cursor-pagination RPC. It supports Discovery and authenticated Following mode, suppresses anonymous author UUIDs and private profile usernames, filters visibility and blocks, and caps each page at 50. Review any new field for identity leakage.
- `set_follow_by_username()` enforces discoverability and block rules; direct follow inserts are revoked. `create_post_comment()` checks reply parent/post integrity; direct comment inserts are revoked. `get_post_comments()` returns a safe author-label projection to authenticated users.
- `get_saved_posts()` is authenticated and applies the same current visibility and block filters as Discovery; bookmarks remain private to their owner.
- `get_community_feed()` exposes only active public communities and reuses post visibility, block, and anonymous-author projection rules. Community membership and post creation are checked by RLS.
- `get_room_listings()` returns a safe projection without author UUIDs or contact details. Direct room reads are revoked; closing and reporting use session-checked functions.
- Migration `20261217000900_private_media_storage.sql` creates the private `hush-media` bucket, path-bound signed upload policies, MIME/size limits, upload intents, media finalization, and safe read URL projections. Use the UI's server actions rather than direct metadata writes. It also adds room/report rate limits.
- Migration `20261217001000_story_workflows.sql` adds story visibility checks, Close Friends, view tracking, reactions, and protected expiry-cleanup RPCs. Configure the server-only `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET`, then schedule `POST /api/maintenance/expired-stories` from a trusted cron service. The route removes storage objects before purging story metadata. Do not schedule the legacy `delete_expired_stories()` RPC.
- Migration `20261217001100_community_polls.sql` adds transactional poll creation and voting, aggregate result projections, and revokes direct poll-table access. Poll posts cannot be created or edited through the normal attributed-post RLS path.
- Migration `20261217001200_moderation_workflows.sql` validates report targets, revokes direct report/audit writes, adds staff-only queue/statistics/resolution functions, and queues removed-content media for the trusted cleanup route. See [staff setup](../docs/admin-setup.md).

## Migration discipline

Treat migrations as append-only after deployment. Create a new timestamped migration for every schema change and test it on a disposable development project before staging or production. Do not edit a migration already applied to a shared environment. This workspace has no configured Supabase project or CLI, so the media, story, poll, and moderation migrations have not been applied or live-tested.
