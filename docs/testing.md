# Hush verification plan

## Current repository checks

Run from the repository root:

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

The automated tests exercise the existing client UI, local journal/demo behavior, feed/room/story Server Action validation, and media intent/finalization action routing. They do **not** execute the Supabase migrations or prove backend security. All migrations must be applied to a disposable Supabase project and exercised with at least two authenticated users before enabling client writes in a shared environment.

## Backend security acceptance checks

On a fresh disposable project, create two normal users and one staff user through a trusted admin workflow. Verify:

- User A cannot read or modify User B's private settings, private profile, bookmarks, notifications, reports, blocks, or authored drafts.
- A normal client cannot insert or update `college_verified_at`, set staff claims, read `anonymous_post_authors`, or read moderation audit rows.
- A normal client cannot select posts directly for the public feed; feed access must be implemented through an explicit, reviewed projection.
- `get_public_feed()` returns cursor pages capped at 50, filters visibility and blocks, suppresses private profile names and anonymous identities, and scopes Following mode to self/followed authors; report investigation resolves anonymous authors only through a server-only moderation path.
- Direct follow inserts and direct comment inserts are denied; the follow RPC enforces discoverability/block rules, and the comment RPC rejects cross-post reply parents.
- Saved posts are visible only to their owner; a bookmarked post disappears from Saved if its visibility changes, it is removed, or either participant blocks the other.
- Public community reads remain available to guests, but joins and community posts require authentication; direct inserts cannot forge another member or post to an unjoined group.
- Room listing projection omits author IDs/contact details and respects blocks; only owners can close listings, and room reports accept supported reasons for open listings.
- A user can only create likes, comments, or bookmarks against an eligible visible post; anonymous authorship stays unavailable through ordinary client queries.
- Cross-user profile edits, forged author IDs, hidden content, expired stories, invalid poll options, unsupported MIME types, and oversized uploads are rejected.
- Signed upload URLs are limited to the intent path; expired intents, oversized objects, MIME mismatches, cross-user finalization, and avatar linkage to another user's media are rejected.
- Stories expire after 24 hours, enforce all four visibility settings and block rules, reject media owned by another user, and never expose Close Friends membership or story-view identities to other users.
- Poll creation requires active community membership and 2–10 unique choices. Voting rejects foreign options, duplicate votes, closed polls, and multiple choices on single-choice polls; aggregate results never contain voter IDs.
- Reports can only target visible/available content and are rate-limited. Nonstaff cannot read the moderation queue, resolve reports, write audit rows, or access queued media cleanup keys; staff removal must create an audit row and hide content.
- A trusted cleanup route removes expired story objects and metadata. Abandoned upload intents and account-deletion storage cleanup require separate workers and remain unimplemented.
- An admin action is impossible without a trusted staff claim and creates an append-only audit record.

Capture the SQL/policy outcomes and project/migration version in the release checklist. Do not use production accounts or data for these checks.

## Manual client test matrix (later phases)

| Surface | Manual checks |
| --- | --- |
| Web desktop | Signup, verified email login, reset, persistent session, profile edit, feed cursor, comments, likes, follows, block/report, keyboard navigation |
| Stories | Upload image/video, confirm 24-hour expiry and visibility for everyone/followers/college/Close Friends, react, remove own story, reject blocked and expired views |
| Android APK | Signed install on a physical device, back navigation, status bar, camera and photo picker permission, upload retry, logout and reinstall |
| iPhone Safari PWA | Add to Home Screen, standalone launch, safe-area layout, upload picker, storage/session refresh behavior, notification limitations |
| Admin | Role provisioning, report queue, content removal, user suspension, audit trail visibility, denial for normal accounts |

These are planned device checks. The PWA files exist but have not been tested on physical iPhone Safari. Supabase credentials/database validation, Android, and admin flows are still unavailable or unconnected.

The service worker caches only the public landing page and an offline document. It deliberately bypasses `/app`, `/auth`, and `/api` so private account responses are never stored by this worker.
