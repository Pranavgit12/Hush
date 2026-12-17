"use server";

import type { FeedCursor, FeedMode, PublicFeedPost } from "../../domain/public-feed";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { attachFeedContent } from "../../lib/feed/attach-content";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PAGE_SIZE = 20;

export type PublicComment = {
  id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  author_label: string;
};

export async function loadPostComments(postId: string): Promise<{ comments: PublicComment[]; error?: string }> {
  if (typeof postId !== "string" || !UUID_PATTERN.test(postId)) return { comments: [], error: "That conversation could not be opened." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { comments: [], error: "Replies are not configured for this environment yet." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { comments: [], error: "Sign in to read replies." };
  const { data, error } = await supabase.rpc("get_post_comments", { p_post_id: postId, p_limit: 50 });
  if (error || !data) return { comments: [], error: "We couldn't load replies. Please try again." };
  return { comments: data as PublicComment[] };
}

export async function createPostComment(input: { postId: string; parentId: string | null; body: string }): Promise<{ ok: boolean; message?: string }> {
  if (!input || typeof input.postId !== "string" || !UUID_PATTERN.test(input.postId)
      || (input.parentId !== null && (typeof input.parentId !== "string" || !UUID_PATTERN.test(input.parentId)))
      || typeof input.body !== "string") {
    return { ok: false, message: "That reply could not be sent." };
  }
  const body = input.body.trim();
  if (body.length < 1 || body.length > 5000) return { ok: false, message: "Replies must be between 1 and 5,000 characters." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Replies are not configured for this environment yet." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in again to reply." };
  const { error } = await supabase.rpc("create_post_comment", {
    p_post_id: input.postId,
    p_parent_id: input.parentId,
    p_body: body,
  });
  if (error) return { ok: false, message: "We couldn't send that reply. The conversation may no longer be available." };
  return { ok: true };
}

export async function createPost(input: { body: string; anonymous: boolean; mediaIds?: string[] }): Promise<{ ok: boolean; message: string }> {
  if (!input || typeof input.body !== "string" || typeof input.anonymous !== "boolean"
      || (input.mediaIds !== undefined && (!Array.isArray(input.mediaIds) || input.mediaIds.length > 4
        || input.mediaIds.some((id) => typeof id !== "string" || !UUID_PATTERN.test(id))
        || new Set(input.mediaIds).size !== input.mediaIds.length))) {
    return { ok: false, message: "That post could not be shared. Please try again." };
  }
  const body = input.body.trim();
  const mediaIds = input.mediaIds ?? [];
  if (body.length > 10000 || (body.length < 1 && mediaIds.length === 0)) {
    return { ok: false, message: "Write a post between 1 and 10,000 characters." };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Hush posting is not configured for this environment yet." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in again to share a post." };

  if (mediaIds.length > 0) {
    const { error } = await supabase.rpc("create_media_post", {
      p_media_ids: mediaIds,
      p_body: body,
      p_anonymous: input.anonymous,
    });
    if (error) return { ok: false, message: "We couldn't share that media post. Please check the file and try again." };
  } else if (input.anonymous) {
    const { error } = await supabase.rpc("create_anonymous_post", { p_body: body });
    if (error) return { ok: false, message: "We couldn't share that post. Please try again." };
  } else {
    const { error } = await supabase.from("posts").insert({
      author_id: user.id,
      post_type: "text",
      body,
      visibility: "public",
      status: "published",
    });
    if (error) return { ok: false, message: "We couldn't share that post. Please try again." };
  }
  return { ok: true, message: "Your post is live." };
}

export async function setPostLike(input: { postId: string; liked: boolean }): Promise<{ ok: boolean; message?: string }> {
  if (!input || typeof input.postId !== "string" || !UUID_PATTERN.test(input.postId) || typeof input.liked !== "boolean") {
    return { ok: false, message: "That post could not be updated." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Likes are not configured for this environment yet." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in again to like a post." };

  if (input.liked) {
    const { error } = await supabase.from("likes").upsert(
      { user_id: user.id, post_id: input.postId },
      { onConflict: "user_id,post_id", ignoreDuplicates: true },
    );
    if (error) return { ok: false, message: "We couldn't like that post. It may no longer be available." };
  } else {
    const { error } = await supabase.from("likes").delete().eq("user_id", user.id).eq("post_id", input.postId);
    if (error) return { ok: false, message: "We couldn't update that like. Please try again." };
  }
  return { ok: true };
}

export async function loadPublicFeed(mode: FeedMode, communityId?: string): Promise<{ posts: PublicFeedPost[]; error?: string }> {
  if (mode !== "discovery" && mode !== "following" && mode !== "saved" && mode !== "community") return { posts: [], error: "Choose a valid feed." };
  if (mode === "community" && (!communityId || !UUID_PATTERN.test(communityId))) return { posts: [], error: "That community could not be opened." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { posts: [], error: "Connect Hush to Supabase to load campus conversations." };
  if (mode === "following" || mode === "saved") {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return { posts: [], error: mode === "saved" ? "Sign in to see your saved posts." : "Sign in to see posts from students you follow." };
  }
  const { data, error } = mode === "community"
    ? await supabase.rpc("get_community_feed", { p_community_id: communityId, p_before_published_at: null, p_before_id: null, p_limit: PAGE_SIZE })
    : mode === "saved"
    ? await supabase.rpc("get_saved_posts", { p_before_published_at: null, p_before_id: null, p_limit: PAGE_SIZE })
    : await supabase.rpc("get_public_feed", {
      p_before_published_at: null,
      p_before_id: null,
      p_limit: PAGE_SIZE,
      p_following_only: mode === "following",
    });
  if (error || !data) return { posts: [], error: "We couldn't load this feed. Please try again." };
  return { posts: await attachFeedContent(supabase, data as PublicFeedPost[]) };
}

export async function loadMorePublicFeed(cursor: FeedCursor, mode: FeedMode, communityId?: string): Promise<{ posts: PublicFeedPost[]; error?: string }> {
  if (!cursor || !UUID_PATTERN.test(cursor.id) || Number.isNaN(Date.parse(cursor.publishedAt))) {
    return { posts: [], error: "That feed position is no longer valid. Refresh to continue." };
  }
  if (mode !== "discovery" && mode !== "following" && mode !== "saved" && mode !== "community") return { posts: [], error: "Choose a valid feed." };
  if (mode === "community" && (!communityId || !UUID_PATTERN.test(communityId))) return { posts: [], error: "That community could not be opened." };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { posts: [], error: "Connect Hush to Supabase to load campus conversations." };

  if (mode === "following" || mode === "saved") {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return { posts: [], error: mode === "saved" ? "Sign in to see your saved posts." : "Sign in to see posts from students you follow." };
  }
  const { data, error } = mode === "community"
    ? await supabase.rpc("get_community_feed", {
      p_community_id: communityId,
      p_before_published_at: cursor.publishedAt,
      p_before_id: cursor.id,
      p_limit: PAGE_SIZE,
    })
    : mode === "saved"
    ? await supabase.rpc("get_saved_posts", {
      p_before_published_at: cursor.publishedAt,
      p_before_id: cursor.id,
      p_limit: PAGE_SIZE,
    })
    : await supabase.rpc("get_public_feed", {
      p_before_published_at: cursor.publishedAt,
      p_before_id: cursor.id,
      p_limit: PAGE_SIZE,
      p_following_only: mode === "following",
    });
  if (error || !data) return { posts: [], error: "We couldn't load more conversations. Please try again." };

  return { posts: await attachFeedContent(supabase, data as PublicFeedPost[]) };
}

export async function setFollowByUsername(input: { username: string; following: boolean }): Promise<{ ok: boolean; following?: boolean; message?: string }> {
  if (!input || typeof input.username !== "string" || !/^[a-zA-Z0-9_]{3,24}$/.test(input.username)
      || typeof input.following !== "boolean") return { ok: false, message: "That profile could not be updated." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Following is not configured for this environment yet." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in again to follow students." };
  const { data, error } = await supabase.rpc("set_follow_by_username", {
    p_username: input.username,
    p_following: input.following,
  });
  if (error) return { ok: false, message: "That profile is unavailable or can't be followed right now." };
  return { ok: true, following: data === true };
}

export async function setPostBookmark(input: { postId: string; bookmarked: boolean }): Promise<{ ok: boolean; message?: string }> {
  if (!input || typeof input.postId !== "string" || !UUID_PATTERN.test(input.postId) || typeof input.bookmarked !== "boolean") {
    return { ok: false, message: "That saved post could not be updated." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Saved posts are not configured for this environment yet." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in again to save posts." };

  if (input.bookmarked) {
    const { error } = await supabase.from("bookmarks").upsert(
      { user_id: user.id, post_id: input.postId },
      { onConflict: "user_id,post_id", ignoreDuplicates: true },
    );
    if (error) return { ok: false, message: "We couldn't save that post. It may no longer be available." };
  } else {
    const { error } = await supabase.from("bookmarks").delete().eq("user_id", user.id).eq("post_id", input.postId);
    if (error) return { ok: false, message: "We couldn't remove that saved post. Please try again." };
  }
  return { ok: true };
}

export async function setCommunityMembership(input: { communityId: string; joined: boolean }): Promise<{ ok: boolean; joined?: boolean; message?: string }> {
  if (!input || typeof input.communityId !== "string" || !UUID_PATTERN.test(input.communityId) || typeof input.joined !== "boolean") {
    return { ok: false, message: "That community could not be updated." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Communities are not configured for this environment yet." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in again to join communities." };

  const { data: membership, error: membershipError } = await supabase.from("community_members")
    .select("member_role").eq("community_id", input.communityId).eq("user_id", user.id).maybeSingle();
  if (membershipError) return { ok: false, message: "We couldn't check your membership. Please try again." };

  if (input.joined) {
    if (membership) return { ok: true, joined: true };
    const { error } = await supabase.from("community_members").upsert(
      { community_id: input.communityId, user_id: user.id, member_role: "member" },
      { onConflict: "community_id,user_id", ignoreDuplicates: true },
    );
    if (error) return { ok: false, message: "We couldn't join that community. It may no longer be available." };
  } else {
    if (!membership) return { ok: true, joined: false };
    if (membership.member_role !== "member") return { ok: false, message: "A community owner or moderator must transfer their role before leaving." };
    const { data, error } = await supabase.from("community_members").delete()
      .eq("community_id", input.communityId).eq("user_id", user.id).eq("member_role", "member")
      .select("community_id").maybeSingle();
    if (error) return { ok: false, message: "We couldn't leave that community. Please try again." };
    if (!data) return { ok: false, message: "We couldn't confirm that you left the community." };
  }
  return { ok: true, joined: input.joined };
}

export async function createCommunityPost(input: { communityId: string; body: string }): Promise<{ ok: boolean; message: string }> {
  if (!input || typeof input.communityId !== "string" || !UUID_PATTERN.test(input.communityId) || typeof input.body !== "string") {
    return { ok: false, message: "That community post could not be shared." };
  }
  const body = input.body.trim();
  if (body.length < 1 || body.length > 10000) return { ok: false, message: "Write a post between 1 and 10,000 characters." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Community posting is not configured for this environment yet." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in again to share with this community." };
  const { error } = await supabase.from("posts").insert({
    author_id: user.id,
    community_id: input.communityId,
    post_type: "text",
    body,
    visibility: "community",
    status: "published",
  });
  if (error) return { ok: false, message: "We couldn't share that post. Join the community and try again." };
  return { ok: true, message: "Your post is live in the community." };
}

