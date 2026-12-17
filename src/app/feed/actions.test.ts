import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock, rpcMock, getUserMock, fromMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
  rpcMock: vi.fn(),
  getUserMock: vi.fn(),
  fromMock: vi.fn(),
}));

vi.mock("../../lib/supabase/server", () => ({ createSupabaseServerClient: createClientMock }));

import { createPost, createPostComment, createCommunityPost, loadPostComments, loadPublicFeed, setCommunityMembership, setFollowByUsername, setPostBookmark } from "./actions";

describe("feed write actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createClientMock.mockResolvedValue({
      auth: { getUser: getUserMock },
      rpc: rpcMock,
      from: fromMock,
    });
    getUserMock.mockResolvedValue({ data: { user: { id: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8" } }, error: null });
    rpcMock.mockResolvedValue({ data: "new-id", error: null });
    fromMock.mockImplementation((table: string) => {
      if (table === "community_members") {
        const lookup = { eq: vi.fn(), maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) };
        lookup.eq.mockImplementation(() => lookup);
        return {
          select: vi.fn(() => lookup),
          upsert: vi.fn().mockResolvedValue({ error: null }),
        };
      }
      return {
        upsert: vi.fn().mockResolvedValue({ error: null }),
        insert: vi.fn().mockResolvedValue({ error: null }),
        delete: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
        }),
      };
    });
  });

  it("rejects an oversized post before contacting Supabase", async () => {
    const result = await createPost({ body: "x".repeat(10001), anonymous: false });
    expect(result.ok).toBe(false);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("requires a signed-in user before writing a post", async () => {
    getUserMock.mockResolvedValue({ data: { user: null }, error: new Error("no session") });
    const result = await createPost({ body: "Campus note", anonymous: true });
    expect(result.ok).toBe(false);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("routes an anonymous post through the private-linkage RPC", async () => {
    const result = await createPost({ body: "  Campus note  ", anonymous: true });
    expect(result.ok).toBe(true);
    expect(rpcMock).toHaveBeenCalledWith("create_anonymous_post", { p_body: "Campus note" });
  });

  it("routes a media post through the ownership-checking database function", async () => {
    const mediaId = "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8";
    const result = await createPost({ body: "Campus photos", anonymous: false, mediaIds: [mediaId] });
    expect(result.ok).toBe(true);
    expect(rpcMock).toHaveBeenCalledWith("create_media_post", {
      p_media_ids: [mediaId], p_body: "Campus photos", p_anonymous: false,
    });
  });

  it("rejects malformed comment and parent IDs", async () => {
    const result = await createPostComment({ postId: "bad-id", parentId: "bad-parent", body: "reply" });
    expect(result.ok).toBe(false);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("routes a nested reply through the database integrity function", async () => {
    const postId = "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8";
    const parentId = "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc9";
    const result = await createPostComment({ postId, parentId, body: "  Good point  " });
    expect(result.ok).toBe(true);
    expect(rpcMock).toHaveBeenCalledWith("create_post_comment", {
      p_post_id: postId,
      p_parent_id: parentId,
      p_body: "Good point",
    });
  });

  it("does not load replies without an authenticated user", async () => {
    getUserMock.mockResolvedValue({ data: { user: null }, error: new Error("no session") });
    const result = await loadPostComments("4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8");
    expect(result.comments).toEqual([]);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("rejects invalid feed modes before calling Supabase", async () => {
    const result = await loadPublicFeed("private" as "discovery");
    expect(result.posts).toEqual([]);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("requests the Following projection only for a signed-in viewer", async () => {
    rpcMock.mockResolvedValue({ data: [], error: null });
    const result = await loadPublicFeed("following");
    expect(result.posts).toEqual([]);
    expect(rpcMock).toHaveBeenCalledWith("get_public_feed", {
      p_before_published_at: null,
      p_before_id: null,
      p_limit: 20,
      p_following_only: true,
    });
  });

  it("routes follows by username so client code never supplies a user ID", async () => {
    rpcMock.mockResolvedValue({ data: true, error: null });
    const result = await setFollowByUsername({ username: "campus_friend", following: true });
    expect(result).toEqual({ ok: true, following: true });
    expect(rpcMock).toHaveBeenCalledWith("set_follow_by_username", {
      p_username: "campus_friend",
      p_following: true,
    });
  });

  it("loads the private Saved feed through its authenticated projection", async () => {
    rpcMock.mockResolvedValue({ data: [], error: null });
    const result = await loadPublicFeed("saved");
    expect(result.posts).toEqual([]);
    expect(rpcMock).toHaveBeenCalledWith("get_saved_posts", {
      p_before_published_at: null,
      p_before_id: null,
      p_limit: 20,
    });
  });

  it("uses only the authenticated owner for bookmark inserts", async () => {
    const result = await setPostBookmark({
      postId: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8",
      bookmarked: true,
    });
    expect(result.ok).toBe(true);
    expect(fromMock).toHaveBeenCalledWith("bookmarks");
  });

  it("joins a community using the authenticated user and member role", async () => {
    const result = await setCommunityMembership({
      communityId: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8",
      joined: true,
    });
    expect(result).toEqual({ ok: true, joined: true });
    expect(fromMock).toHaveBeenCalledWith("community_members");
    expect(fromMock.mock.results.at(-1)?.value.upsert).toHaveBeenCalledWith(
      { community_id: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8", user_id: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8", member_role: "member" },
      { onConflict: "community_id,user_id", ignoreDuplicates: true },
    );
  });

  it("creates community posts with the selected community and scoped visibility", async () => {
    const result = await createCommunityPost({
      communityId: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8",
      body: "  Study group tonight?  ",
    });
    expect(result.ok).toBe(true);
    expect(fromMock).toHaveBeenCalledWith("posts");
    expect(fromMock.mock.results.at(-1)?.value.insert).toHaveBeenCalledWith({
      author_id: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8",
      community_id: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8",
      post_type: "text",
      body: "Study group tonight?",
      visibility: "community",
      status: "published",
    });
  });
});
