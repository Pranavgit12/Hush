import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicPoll } from "../../domain/polls";

const { castPollVoteMock } = vi.hoisted(() => ({ castPollVoteMock: vi.fn() }));
vi.mock("../polls/actions", () => ({ castPollVote: castPollVoteMock }));

import { PollCard } from "./poll-card";

const poll: PublicPoll = {
  postId: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc9",
  closesAt: null,
  allowMultiple: false,
  totalVotes: 0,
  closed: false,
  options: [
    { id: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cca", label: "North Cafe", position: 0, votes: 0, votedByMe: false },
    { id: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312ccb", label: "Library kiosk", position: 1, votes: 0, votedByMe: false },
  ],
};

describe("poll card", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    castPollVoteMock.mockResolvedValue({ ok: true, poll: {
      ...poll, totalVotes: 1,
      options: poll.options.map((option, index) => ({ ...option, votes: index === 0 ? 1 : 0, votedByMe: index === 0 })),
    } });
  });

  it("records a selected vote and displays aggregate results", async () => {
    const user = userEvent.setup();
    render(<PollCard postId={poll.postId} initialPoll={poll} signedIn />);
    await user.click(screen.getByRole("button", { name: "North Cafe" }));
    await user.click(screen.getByRole("button", { name: "Vote" }));
    await waitFor(() => expect(castPollVoteMock).toHaveBeenCalledWith({ postId: poll.postId, optionIds: [poll.options[0].id] }));
    expect(await screen.findByText("100% · 1")).toBeInTheDocument();
    expect(screen.getByText("1 vote")).toBeInTheDocument();
  });
});
