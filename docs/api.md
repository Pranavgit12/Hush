# Hush API contracts

## Authentication

Hush uses Supabase Auth from Next.js Server Actions. The browser does not call the legacy JSON auth server. Session cookies are HttpOnly and SameSite=Lax, and Secure in production; the browser cannot read access or refresh tokens.

| Flow | Route/action | Behavior |
| --- | --- | --- |
| Signup | /auth?mode=signup → signUpAction | Validates full name, username, personal email, and password; stores profile basics in trusted Auth metadata; requires email confirmation when enabled in Supabase Auth. |
| Sign in | /auth?mode=login → signInAction | Email/password login; session cookies are handled through @supabase/ssr. |
| Verify email | /auth/callback | Exchanges PKCE code or verifies an allowed email OTP type, then redirects only to a same-origin path. |
| Password reset | /auth?mode=reset → resetPasswordAction | Always returns the same confirmation message to avoid revealing whether an email has an account. |
| Set new password | /auth?mode=update-password → updatePasswordAction | Requires the recovery session established by the callback. |
| Sign out | signOutAction | Revokes the current Supabase session and redirects to login. |

The server-side /app route checks signed claims before rendering the existing client shell. Keep authorization in the database/RLS or a server action; client routing is not an access boundary.

## Public feed

get_public_feed(p_before_published_at, p_before_id, p_limit, p_following_only) is the public read contract.

- First request: pass both cursor fields as null.
- Next request: pass the last row's published_at and id.
- p_limit is clamped to 1–50 (Hush requests 20).
- A partial cursor is rejected.
- Results are ordered by (published_at DESC, id DESC).
- The projection includes no author UUID. author_label is a username for attributed posts or the public pseudonym for anonymous posts.
- Private profile usernames are suppressed; `followed_by_me` and `can_follow_author` expose only viewer-specific relationship state and a safe eligibility boolean.
- Visibility checks, mutual blocking, and author-ID suppression run inside the SQL function.
- Direct posts table selection remains owner/staff only.

The Next route /feed calls this RPC server-side. Cursor continuation and feed changes use validated Server Actions. `p_following_only` includes the viewer's own posts and followed authors and requires an authenticated session. `liked_by_me`, `followed_by_me`, and `can_follow_author` are derived from the current session; anonymous visitors receive false values.

## Post creation

The signed-in feed composer calls the `createPost` Server Action with only `body` and an explicit `anonymous` choice. The action validates shape and length and verifies the current Supabase user server-side. Attributed text posts are inserted under the user's RLS policy. Anonymous text posts call `create_anonymous_post(p_body)`, a restricted database function that derives the author from `auth.uid()`, writes the post and private author linkage atomically, and returns no author identifier to the client. The public feed continues to expose only the safe projection.

The feed like button calls `setPostLike` with a post ID and desired boolean state. The Server Action validates both, derives the user from the Supabase session, and relies on likes table RLS plus `can_interact_with_post` to enforce visibility and block rules. Counts and the optimistic UI state are refreshed from the successful action.

Discovery and Following share `get_public_feed`; Saved uses the authenticated `get_saved_posts` projection. Cursors and modes are passed server-side. Following mode includes the viewer's own posts plus followed authors. Saved results remain subject to current visibility and block rules. Projections suppress private profile names and anonymous author identity, expose viewer-only `bookmarked_by_me`, and only mark an author followable when the profile is public, discoverable, not the viewer, and not blocked. Follow changes resolve a username inside `set_follow_by_username`; direct follow inserts are revoked so callers cannot bypass profile and block checks.

Reply loading uses `get_post_comments`, returning comment body, timestamps, parent IDs, and public profile labels without author UUIDs. Nonpublic profile names are shown as “Hush student”; blocked users are filtered. `create_post_comment` checks the session, post visibility, body bounds, and that a reply parent belongs to the target post. Direct comment inserts are revoked so the same-post parent rule cannot be bypassed. Replies are available to signed-in students; feed media is supported, while post editing and deletion remain pending.

## Media uploads

`prepareMediaUpload` validates kind, MIME type, and byte size, verifies the current user, and inserts an owner-bound upload intent. PostgreSQL enforces per-kind size limits and an hourly upload quota. The server mints a one-path signed upload token for the private `hush-media` bucket; the browser uploads with that token using a non-persistent publishable-key client.

`finalizeMediaUpload` checks the stored object size and MIME metadata against its intent before creating the media row. `createPost` atomically attaches one video or up to four images to a post, including an explicitly anonymous post. The server returns five-minute signed read URLs only for media whose parent content is visible to the viewer. Direct media metadata writes are revoked. Avatar media can only be linked through `set_profile_avatar`, which checks ownership.

The feed UI supports media posts and stories. Avatar UI, media scanning/transcoding, thumbnails, abandoned-upload cleanup, and account-deletion storage cleanup are not implemented. MIME validation currently checks declared and stored metadata, not encoded file contents.

## Stories

The feed story rail uploads one image or video through the same private-bucket intent flow. `create_story` verifies the finalized media belongs to the current user and is specifically story media, then assigns a 24-hour expiry and one of four visibility levels: everyone, followers, college, or Close Friends. `get_active_stories` returns only visible, unexpired stories with private profile names suppressed. The server signs media URLs for five minutes. Story views and reactions are recorded through visibility-checked functions; reactions are limited to a small allowlist and create a recipient notification. Direct story and view table access is revoked.

Close Friends names are stored as private user IDs and only exposed back to the list owner. Expired story file cleanup is available at `POST /api/maintenance/expired-stories`; configure `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` only in server secrets and call it from a trusted scheduler. The workspace does not have a deployed cron schedule.

## Room listings


## Communities

`/communities` lists active public communities. The initial migration seeds Technology, Gaming, Relationships, Startups, Placements, Academics, and Entertainment; college-specific groups require trusted setup after a college is onboarded. Membership inserts are limited to the current user joining active public communities. `get_community_feed` returns the same safe post projection with visibility and block filters. Community post insertion is allowed only while the author is a member, enforced by the posts RLS policy as well as `createCommunityPost` input checks. Rules are displayed from the community's stored JSON list when configured.

Community members can create polls with 2–10 unique options, single or multiple choice, and an optional close time within 30 days. `create_community_poll` creates the post, poll, and options atomically. `cast_poll_vote` locks the poll, checks current visibility, validates option ownership and close time, and enforces single-choice and per-user rules. `get_poll_results` returns aggregate option counts and the viewer's own selections without voter identities. Direct poll and vote table writes/reads are revoked. Poll creation and voting have per-user rate limits.

## Reports and moderation

`create_content_report` validates target availability and the reporter's visibility for posts, comments, rooms, communities, profiles, and stories. Direct report writes and moderation-audit writes are revoked. `/admin` is gated by the trusted `app_metadata.role` claim and the queue/resolve/statistics RPCs independently repeat the staff check. Review, dismiss, and supported removals append audit actions. Removed post/story/community media is put on the server-only cleanup queue. Profile suspension and account bans are not yet implemented.

