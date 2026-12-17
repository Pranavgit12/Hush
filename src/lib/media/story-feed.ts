import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActiveStory } from "../../domain/stories";
import { createSupabaseMediaStorage } from "./server-storage";

type StoryRow = Omit<ActiveStory, "signed_url"> & { bucket: string; object_key: string };

export async function loadActiveStories(client: SupabaseClient): Promise<ActiveStory[]> {
  const { data, error } = await client.rpc("get_active_stories", { p_limit: 80 });
  if (error || !data?.length) return [];
  const rows = data as StoryRow[];
  const signed = await createSupabaseMediaStorage(client).createReadUrls(rows.map((row) => row.object_key), 300);
  const urls = new Map(signed.map((entry) => [entry.objectKey, entry.signedUrl]));
  return rows.flatMap((row) => {
    const signedUrl = urls.get(row.object_key);
    return signedUrl ? [{
      story_id: row.story_id,
      media_id: row.media_id,
      mime_type: row.mime_type,
      author_label: row.author_label,
      caption: row.caption,
      visibility: row.visibility,
      created_at: row.created_at,
      expires_at: row.expires_at,
      viewed_by_me: row.viewed_by_me,
      is_mine: row.is_mine,
      signed_url: signedUrl,
    }] : [];
  });
}
