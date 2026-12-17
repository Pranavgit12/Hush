import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { PublicFeedMedia, PublicFeedPost } from "../../domain/public-feed";
import { createSupabaseMediaStorage } from "./server-storage";

type FeedMediaRow = { post_id: string; media_id: string; mime_type: string; width: number | null; height: number | null };
type StorageAccessRow = { media_id: string; bucket: string; object_key: string; mime_type: string; media_kind: string };

export async function attachFeedMedia(client: SupabaseClient, posts: PublicFeedPost[]): Promise<PublicFeedPost[]> {
  if (posts.length === 0) return posts;
  const postIds = posts.map((post) => post.id);
  const { data: rows, error } = await client.rpc("get_post_media", { p_post_ids: postIds });
  if (error || !rows || rows.length === 0) return posts.map((post) => ({ ...post, media: [] }));
  const attachments = rows as FeedMediaRow[];
  const { data: accessRows, error: accessError } = await client.rpc("get_media_storage_access", {
    p_media_ids: attachments.map((row) => row.media_id),
  });
  if (accessError || !accessRows) return posts.map((post) => ({ ...post, media: [] }));
  const access = accessRows as StorageAccessRow[];
  const signed = await createSupabaseMediaStorage(client).createReadUrls(access.map((row) => row.object_key), 300);
  const signedByKey = new Map(signed.map((row) => [row.objectKey, row.signedUrl]));
  const urlByMediaId = new Map(access.flatMap((row) => {
    const url = signedByKey.get(row.object_key);
    return url ? [[row.media_id, url] as const] : [];
  }));
  const mediaByPost = new Map<string, PublicFeedMedia[]>();
  for (const row of attachments) {
    const signedUrl = urlByMediaId.get(row.media_id);
    if (!signedUrl) continue;
    const items = mediaByPost.get(row.post_id) ?? [];
    items.push({ id: row.media_id, mime_type: row.mime_type, width: row.width, height: row.height, signed_url: signedUrl });
    mediaByPost.set(row.post_id, items);
  }
  return posts.map((post) => ({ ...post, media: mediaByPost.get(post.id) ?? [] }));
}
