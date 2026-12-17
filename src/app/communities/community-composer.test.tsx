import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { createCommunityPostMock, createCommunityPollMock, refreshMock } = vi.hoisted(() => ({
  createCommunityPostMock: vi.fn(), createCommunityPollMock: vi.fn(), refreshMock: vi.fn(),
}));
vi.mock("../feed/actions", () => ({ createCommunityPost: createCommunityPostMock }));
vi.mock("../polls/actions", () => ({ createCommunityPoll: createCommunityPollMock }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: refreshMock }) }));

import { CommunityComposer } from "./community-composer";

describe("community poll composer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createCommunityPollMock.mockResolvedValue({ ok: true, message: "Poll created." });
    createCommunityPostMock.mockResolvedValue({ ok: true, message: "Post created." });
  });

  it("submits the question and unique options through the poll action", async () => {
    const user = userEvent.setup();
    render(<CommunityComposer communityId="4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8" />);
    await user.click(screen.getByRole("button", { name: "Poll" }));
    await user.type(screen.getByLabelText("Ask a question"), "Favorite campus cafe?");
    await user.type(screen.getByLabelText("Option 1"), "North Cafe");
    await user.type(screen.getByLabelText("Option 2"), "Library kiosk");
    await user.click(screen.getByLabelText("Allow multiple choices"));
    await user.click(screen.getByRole("button", { name: "Create poll" }));
    await waitFor(() => expect(createCommunityPollMock).toHaveBeenCalledWith({
      communityId: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8",
      body: "Favorite campus cafe?",
      options: ["North Cafe", "Library kiosk"],
      allowMultiple: true,
      closesAt: null,
    }));
    expect(refreshMock).toHaveBeenCalledOnce();
  });
});
