import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseMediaStorage } from "../../../../lib/media/server-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorized(request: Request, expectedSecret: string | undefined): boolean {
  if (!expectedSecret) return false;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const left = Buffer.from(supplied);
  const right = Buffer.from(expectedSecret);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: Request): Promise<Response> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!isAuthorized(request, process.env.CRON_SECRET)) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  if (!url || !serviceRoleKey) {
    return Response.json({ error: "Maintenance is not configured" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const supabase = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: batches, error: batchesError } = await supabase.rpc("get_account_deletion_batches", { p_limit: 50 });
  if (batchesError) return Response.json({ error: "Couldn't list account deletion cleanup" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  for (const batch of (batches ?? []) as Array<{ batch_id: string }>) {
    const { error } = await supabase.rpc("activate_account_deletion_cleanup", { p_batch_id: batch.batch_id });
    if (error) return Response.json({ error: "Couldn't queue account media cleanup" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
  const { data: expired, error: lookupError } = await supabase.rpc("get_expired_story_media", { p_limit: 100 });
  if (lookupError) return Response.json({ error: "Couldn't list expired media" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  const { data: queued, error: queueError } = await supabase.rpc("get_pending_media_cleanup", { p_limit: 100 });
  if (queueError) return Response.json({ error: "Couldn't list moderation cleanup media" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  const expiredMedia = (expired ?? []) as Array<{ media_id: string; bucket: string; object_key: string }>;
  const queuedMedia = (queued ?? []) as Array<{ media_id: string; bucket: string; object_key: string }>;
  const media = [...expiredMedia, ...queuedMedia];
  if (media.length === 0) return Response.json({ removed: 0, deletionBatchesProcessed: (batches ?? []).length }, { headers: { "Cache-Control": "no-store" } });

  const keysByBucket = new Map<string, string[]>();
  for (const item of media) {
    const keys = keysByBucket.get(item.bucket) ?? [];
    if (!keys.includes(item.object_key)) keys.push(item.object_key);
    keysByBucket.set(item.bucket, keys);
  }
  for (const [bucket, keys] of keysByBucket) {
    const { error } = await createSupabaseMediaStorage(supabase, bucket).remove(keys);
    if (error) return Response.json({ error: "Couldn't remove expired story files" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }

  if (expiredMedia.length > 0) {
    const { error: purgeError } = await supabase.rpc("purge_expired_story_media", {
      p_media_ids: [...new Set(expiredMedia.map((item) => item.media_id))],
    });
    if (purgeError) return Response.json({ error: "Files were removed, but story metadata cleanup failed" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
  if (queuedMedia.length > 0) {
    const { error: queuePurgeError } = await supabase.rpc("complete_media_cleanup", {
      p_media_ids: [...new Set(queuedMedia.map((item) => item.media_id))],
    });
    if (queuePurgeError) return Response.json({ error: "Files were removed, but moderation media cleanup failed" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
  return Response.json({ removed: new Set(media.map((item) => item.media_id)).size, deletionBatchesProcessed: (batches ?? []).length }, { headers: { "Cache-Control": "no-store" } });
}
