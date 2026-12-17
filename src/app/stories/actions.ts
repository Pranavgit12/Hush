"use server";

import { createSupabaseServerClient } from "../../lib/supabase/server";
import { loadActiveStories } from "../../lib/media/story-feed";
import { createSupabaseMediaStorage } from "../../lib/media/server-storage";
import { STORY_REACTIONS, type ActiveStory, type StoryReaction, type StoryVisibility } from "../../domain/stories";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VISIBILITIES: StoryVisibility[] = ["everyone", "followers", "college", "close_friends"];

export async function loadStories(): Promise<{ stories: ActiveStory[]; error?: string }> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { stories: [], error: "Stories are not configured for this environment." };
  const { error } = await supabase.auth.getUser();
  if (error) return { stories: [], error: "Sign in again to load stories." };
  return { stories: await loadActiveStories(supabase) };
}

export async function createStory(input: { mediaId: string; caption: string; visibility: StoryVisibility }): Promise<{ ok: boolean; error?: string }> {
  if (!input || typeof input.mediaId !== "string" || !UUID.test(input.mediaId)
      || typeof input.caption !== "string" || input.caption.trim().length > 500
      || !VISIBILITIES.includes(input.visibility)) return { ok: false, error: "Check the story details and try again." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Stories are not configured for this environment." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, error: "Sign in again to share a story." };
  const { error } = await supabase.rpc("create_story", {
    p_media_id: input.mediaId, p_caption: input.caption.trim(), p_visibility: input.visibility,
  });
  return error ? { ok: false, error: "We couldn't share this story. Check the media and try again." } : { ok: true };
}

export async function saveCloseFriends(usernames: string): Promise<{ ok: boolean; error?: string }> {
  if (typeof usernames !== "string") return { ok: false, error: "Check the usernames and try again." };
  const normalized = usernames.split(/[\s,]+/).map((name) => name.trim()).filter(Boolean);
  if (normalized.length > 50 || normalized.some((name) => !/^[a-zA-Z0-9_]{3,24}$/.test(name))
      || new Set(normalized.map((name) => name.toLowerCase())).size !== normalized.length) {
    return { ok: false, error: "Enter up to 50 unique usernames, separated by commas." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Stories are not configured for this environment." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, error: "Sign in again to update Close Friends." };
  const { error } = await supabase.rpc("set_story_close_friends", { p_usernames: normalized });
  return error ? { ok: false, error: "One or more usernames are unavailable, or couldn't be saved." } : { ok: true };
}

export async function loadCloseFriends(): Promise<{ usernames: string[]; error?: string }> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { usernames: [], error: "Stories are not configured for this environment." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { usernames: [], error: "Sign in again to load Close Friends." };
  const { data, error } = await supabase.rpc("get_story_close_friends");
  if (error || !data) return { usernames: [], error: "We couldn't load your Close Friends list." };
  return { usernames: (data as Array<{ username: string }>).map((row) => row.username) };
}

export async function markStoryViewed(storyId: string): Promise<boolean> {
  if (typeof storyId !== "string" || !UUID.test(storyId)) return false;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return false;
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return false;
  const { data, error } = await supabase.rpc("mark_story_viewed", { p_story_id: storyId });
  return !error && data === true;
}

export async function reactToStory(storyId: string, reaction: StoryReaction): Promise<{ ok: boolean; error?: string }> {
  if (typeof storyId !== "string" || !UUID.test(storyId) || !STORY_REACTIONS.includes(reaction)) {
    return { ok: false, error: "Choose a valid story reaction." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Stories are not configured for this environment." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, error: "Sign in again to react to a story." };
  const { error } = await supabase.rpc("react_to_story", { p_story_id: storyId, p_reaction: reaction });
  return error ? { ok: false, error: "We couldn't send this reaction. The story may have expired." } : { ok: true };
}

export async function deleteStory(storyId: string): Promise<{ ok: boolean; error?: string }> {
  if (typeof storyId !== "string" || !UUID.test(storyId)) return { ok: false, error: "That story is unavailable." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Stories are not configured for this environment." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, error: "Sign in again to remove your story." };
  const { data: stories } = await supabase.rpc("get_active_stories", { p_limit: 100 });
  const story = (stories as Array<{ story_id: string; media_id: string; object_key: string; is_mine: boolean }> | null)
    ?.find((row) => row.story_id === storyId && row.is_mine);
  if (!story) return { ok: false, error: "That story is unavailable." };
  const storage = createSupabaseMediaStorage(supabase);
  const { error: storageError } = await storage.remove([story.object_key]);
  if (storageError) return { ok: false, error: "We couldn't remove the stored media." };
  const { data, error } = await supabase.rpc("delete_story", { p_story_id: storyId });
  if (error || data !== true) return { ok: false, error: "The media is removed, but the story still needs cleanup." };
  const { error: metadataError } = await supabase.rpc("delete_media_metadata", { p_media_id: story.media_id });
  return metadataError ? { ok: false, error: "The story was removed; media metadata needs cleanup." } : { ok: true };
}
