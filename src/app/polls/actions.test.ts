import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock, getUserMock, rpcMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(), getUserMock: vi.fn(), rpcMock: vi.fn(),
}));
vi.mock("../../lib/supabase/server", () => ({ createSupabaseServerClient: createClientMock }));

import { castPollVote, createCommunityPoll, loadPollResults } from "./actions";

const communityId = "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8";
const postId = "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc9";
const optionA = "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cca";
const optionB = "4b1d67a2-2f6f-4bc3-a16d-09f6c0312ccb";

describe("community poll actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createClientMock.mockResolvedValue({ auth: { getUser: getUserMock }, rpc: rpcMock });
    getUserMock.mockResolvedValue({ data: { user: { id: communityId } }, error: null });
    rpcMock.mockResolvedValue({ data: true, error: null });
  });

  it("rejects duplicate or too few options before contacting the backend", async () => {
    const result = await createCommunityPoll({
      communityId, body: "Choose", options: ["Yes", " yes "], allowMultiple: false, closesAt: null,
    });
    expect(result.ok).toBe(false);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("creates a bounded poll through the transactional RPC", async () => {
    const result = await createCommunityPoll({
      communityId, body: "  Favorite lunch spot? ", options: ["Cafe", "Mess"], allowMultiple: true, closesAt: null,
    });
    expect(result.ok).toBe(true);
    expect(rpcMock).toHaveBeenCalledWith("create_community_poll", {
      p_community_id: communityId, p_body: "Favorite lunch spot?", p_options: ["Cafe", "Mess"],
      p_allow_multiple: true, p_closes_at: null,
    });
  });

  it("casts a vote and refreshes aggregate results without exposing voter records", async () => {
    rpcMock.mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: [
      { post_id: postId, closes_at: null, allow_multiple: false, total_votes: 3, option_id: optionA, label: "Cafe", position: 0, vote_count: 2, voted_by_me: true, is_closed: false },
      { post_id: postId, closes_at: null, allow_multiple: false, total_votes: 3, option_id: optionB, label: "Mess", position: 1, vote_count: 1, voted_by_me: false, is_closed: false },
    ], error: null });
    const result = await castPollVote({ postId, optionIds: [optionA] });
    expect(result.ok).toBe(true);
    expect(result.poll?.totalVotes).toBe(3);
    expect(result.poll?.options[0].votedByMe).toBe(true);
    expect(rpcMock).toHaveBeenNthCalledWith(1, "cast_poll_vote", { p_post_id: postId, p_option_ids: [optionA] });
    expect(rpcMock).toHaveBeenNthCalledWith(2, "get_poll_results", { p_post_ids: [postId] });
  });

  it("loads results through the safe aggregate projection", async () => {
    rpcMock.mockResolvedValue({ data: [{
      post_id: postId, closes_at: null, allow_multiple: false, total_votes: 0,
      option_id: optionA, label: "Cafe", position: 0, vote_count: 0, voted_by_me: false, is_closed: false,
    }], error: null });
    const result = await loadPollResults(postId);
    expect(result.poll?.options).toHaveLength(1);
    expect(rpcMock).toHaveBeenCalledWith("get_poll_results", { p_post_ids: [postId] });
  });
});
