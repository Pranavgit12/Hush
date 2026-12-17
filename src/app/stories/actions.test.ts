import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock, getUserMock, rpcMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(), getUserMock: vi.fn(), rpcMock: vi.fn(),
}));

vi.mock("../../lib/supabase/server", () => ({ createSupabaseServerClient: createClientMock }));
vi.mock("../../lib/media/story-feed", () => ({ loadActiveStories: vi.fn().mockResolvedValue([]) }));

import { createStory, markStoryViewed, reactToStory, saveCloseFriends } from "./actions";

describe("story Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createClientMock.mockResolvedValue({ auth: { getUser: getUserMock }, rpc: rpcMock });
    getUserMock.mockResolvedValue({ data: { user: { id: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8" } }, error: null });
    rpcMock.mockResolvedValue({ data: true, error: null });
  });

  it("rejects malformed story media before connecting to Supabase", async () => {
    const result = await createStory({ mediaId: "bad", caption: "hi", visibility: "everyone" });
    expect(result.ok).toBe(false);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("creates a story from the verified user's uploaded media", async () => {
    const mediaId = "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8";
    const result = await createStory({ mediaId, caption: "  Campus sunset  ", visibility: "followers" });
    expect(result.ok).toBe(true);
    expect(rpcMock).toHaveBeenCalledWith("create_story", {
      p_media_id: mediaId, p_caption: "Campus sunset", p_visibility: "followers",
    });
  });

  it("rejects unsupported reactions and validates story view writes", async () => {
    const storyId = "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8";
    expect(await reactToStory(storyId, "<script>" as never)).toMatchObject({ ok: false });
    expect(rpcMock).not.toHaveBeenCalled();
    expect(await markStoryViewed("bad-id")).toBe(false);
    expect(rpcMock).not.toHaveBeenCalled();
    expect(await markStoryViewed(storyId)).toBe(true);
    expect(rpcMock).toHaveBeenCalledWith("mark_story_viewed", { p_story_id: storyId });
  });

  it("normalizes and sends a bounded Close Friends list", async () => {
    const result = await saveCloseFriends(" aria, sam_24 ");
    expect(result.ok).toBe(true);
    expect(rpcMock).toHaveBeenCalledWith("set_story_close_friends", { p_usernames: ["aria", "sam_24"] });
    expect(await saveCloseFriends("aria, ARIA")).toMatchObject({ ok: false });
  });
});
