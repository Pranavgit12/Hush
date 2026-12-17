# Hush staff access and moderation

## Assign staff roles

Hush's `is_platform_staff()` policy helper reads `app_metadata.role` from the verified access token. Supported roles are `admin` and `moderator`. Assign these roles only through a trusted Supabase Auth admin operation. Never use editable `user_metadata` or a profile field for authorization, and never put a service key in a browser bundle.

Supabase's `auth.admin.updateUserById()` is a server-only operation and supports `app_metadata` updates. Use a separate, access-controlled administrative script or the Supabase dashboard/API to assign a role, then have the user refresh their session so a new token carries the claim. [Supabase updateUserById](https://supabase.com/docs/reference/javascript/auth-admin-updateuserbyid) documents the server-only constraint; [Supabase user management](https://supabase.com/docs/guides/auth/managing-user-data) explains why authorization data belongs in `app_metadata` rather than user-editable metadata.

Example trusted server-side call:

```ts
const { data: { user } } = await supabase.auth.admin.getUserById(userId);
await supabase.auth.admin.updateUserById(userId, {
  app_metadata: { ...user.app_metadata, role: "moderator" },
});
```

Preserve any existing `app_metadata` keys when changing a role. Keep the service key in a trusted environment only.

## Review reports

Open `/admin` while signed in as a staff member. The route checks the current role through Supabase and the database RPCs independently enforce the same role check. The queue supports open, reviewing, actioned, dismissed, and all views. Staff can move a report into review, dismiss it, or remove supported content. Each decision requires a reason and writes an audit row with the staff member, target, report, and timestamp.

Report intake is validated against content the reporter can access. Direct report inserts and audit writes are revoked. Removed posts, stories, and communities enqueue private media for the trusted maintenance route at `POST /api/maintenance/expired-stories`; schedule that route using `CRON_SECRET` and keep `SUPABASE_SERVICE_ROLE_KEY` in server secrets.

Account deletion is available at `/settings/account` and requires the current password plus typing `DELETE`. The server stages object keys, deletes the Auth user with the server-only admin API, and queues media cleanup only after the Auth record is gone. Schedule `POST /api/maintenance/expired-stories` with `CRON_SECRET`; the worker waits two hours after queueing before deleting files so signed uploads can expire. Failed Auth deletion cancels the staged cleanup batch.

Profile suspension, account bans, and admin user management are not implemented yet. Profile reports can be reviewed and dismissed; the dashboard does not claim it can suspend a user.
