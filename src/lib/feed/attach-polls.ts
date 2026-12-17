import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PublicFeedPost } from "../../domain/public-feed";
import { groupPollRows, type PollResultRow } from "../../domain/polls";

export async function attachFeedPolls(client: SupabaseClient, posts: PublicFeedPost[]): Promise<PublicFeedPost[]> {
  const pollPosts = posts.filter((post) => post.post_type === "poll");
  if (pollPosts.length === 0) return posts.map((post) => ({ ...post, poll: null }));
  const { data, error } = await client.rpc("get_poll_results", { p_post_ids: pollPosts.map((post) => post.id) });
  if (error || !data) return posts.map((post) => ({ ...post, poll: null }));
  const grouped = groupPollRows(data as PollResultRow[]);
  return posts.map((post) => ({ ...post, poll: grouped.get(post.id) ?? null }));
}
