import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PublicFeedPost } from "../../domain/public-feed";
import { attachFeedMedia } from "../media/feed-media";
import { attachFeedPolls } from "./attach-polls";

export async function attachFeedContent(client: SupabaseClient, posts: PublicFeedPost[]): Promise<PublicFeedPost[]> {
  const withMedia = await attachFeedMedia(client, posts);
  return attachFeedPolls(client, withMedia);
}
