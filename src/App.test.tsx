import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { AppRoutes } from "./App";
import { JournalProvider } from "./contexts/JournalContext";
import { LocalJournalRepository } from "./data/journalRepository";
import type { JournalEntry } from "./domain/journal";

function renderApp(path = "/app") {
  const repository = new LocalJournalRepository(window.localStorage);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <JournalProvider repository={repository}>
        <AppRoutes />
      </JournalProvider>
    </MemoryRouter>,
  );
}

const entry: JournalEntry = {
  id: "reflection-1",
  title: "A quiet morning",
  body: "I took a slow walk before breakfast.",
  date: "2026-12-14",
  mood: "great",
  tags: ["outside"],
  createdAt: "2026-12-14T08:00:00.000Z",
  updatedAt: "2026-12-14T08:00:00.000Z",
};

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(cleanup);

describe("Hush journal flows", () => {
  it("opens the campus feed with the temporary demo account", async () => {
    const user = userEvent.setup();
    renderApp("/");

    await user.click(await screen.findByRole("link", { name: /continue with demo account/i }));

    expect(await screen.findByRole("heading", { name: "Campus conversations" })).toBeInTheDocument();
  });
  it("shows a campus feed with working filters and reactions", async () => {
    const user = userEvent.setup();
    renderApp("/app");

    expect(await screen.findByRole("heading", { name: "Campus conversations" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Does anyone else feel completely lost in final year?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Questions" }));
    expect(screen.getByRole("heading", { name: "Can I get a decent internship with no previous experience?" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Does anyone else feel completely lost in final year?" })).not.toBeInTheDocument();

    const likeButton = screen.getByRole("button", { name: "Like · 92" });
    await user.click(likeButton);
    expect(likeButton).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Show comments · 1" }));
    await user.type(screen.getByRole("textbox", { name: "Write a comment" }), "Thanks for sharing this.");
    await user.click(screen.getByRole("button", { name: "Reply" }));
    expect(await screen.findByText("Thanks for sharing this.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hide comments · 2" })).toBeInTheDocument();
  });

  it("navigates to rooms and supports joining and leaving a room", async () => {
    const user = userEvent.setup();
    renderApp("/app");
    await screen.findByRole("heading", { name: "Campus conversations" });
    const navigation = within(screen.getByRole("navigation", { name: "Main navigation" }));
    await user.click(navigation.getByRole("link", { name: "Room" }));

    expect(await screen.findByRole("heading", { name: "Room" })).toBeInTheDocument();
    const joinButton = screen.getAllByRole("button", { name: "Join room" })[0];
    await user.click(joinButton);
    expect(screen.getAllByRole("button", { name: "Joined" })[0]).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "View Study, softly details" }));
    expect(await screen.findByRole("heading", { name: "Study, softly" })).toBeInTheDocument();
    expect(screen.getByText(/does not connect to a live community/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Leave room/i }));
    expect(screen.getByRole("button", { name: "Join room" })).toBeInTheDocument();
  });

  it("searches sample content and saves a reel to the profile", async () => {
    const user = userEvent.setup();
    renderApp("/app");
    await screen.findByRole("heading", { name: "Campus conversations" });
    const navigation = within(screen.getByRole("navigation", { name: "Main navigation" }));
    await user.click(navigation.getByRole("link", { name: "Search" }));
    const search = await screen.findByRole("searchbox", { name: "Search people, rooms and conversations" });
    await user.type(search, "internship");
    expect(await screen.findByText(/decent internship with no previous experience/i)).toBeInTheDocument();

    await user.click(navigation.getByRole("link", { name: "Reels" }));
    await user.click(await screen.findByRole("button", { name: "Save" }));
    await user.click(navigation.getByRole("link", { name: "Profile" }));
    await user.click(await screen.findByRole("button", { name: /Saved/ }));
    expect(await screen.findByText("Orbit Fox · Reel preview")).toBeInTheDocument();
  });

  it("changes appearance from the mode menu and persists the selection", async () => {
    const user = userEvent.setup();
    renderApp("/app");
    await screen.findByRole("heading", { name: "Campus conversations" });
    await user.click(screen.getByRole("button", { name: "Mode" }));
    await user.click(screen.getByRole("menuitemradio", { name: "Light" }));

    expect(document.querySelector(".hush-app")).toHaveAttribute("data-mode", "light");
    expect(window.localStorage.getItem("hush:appearance")).toBe("light");
  });

  it("opens Inbox from the header and sends a local message", async () => {
    const user = userEvent.setup();
    renderApp("/app");
    await screen.findByRole("heading", { name: "Campus conversations" });
    await user.click(screen.getByRole("link", { name: "Open Inbox" }));

    expect(await screen.findByRole("heading", { name: "Inbox" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Quiet Sunflower/ }));
    expect(await screen.findAllByText("Thank you for making space for this.")).toHaveLength(2);
    expect(screen.queryByText("Unread")).not.toBeInTheDocument();

    await user.type(screen.getByRole("textbox", { name: "Write a message" }), "I appreciate the kind note.");
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findAllByText("I appreciate the kind note.")).toHaveLength(2);
    expect(screen.getByRole("button", { name: /Quiet Sunflower.*I appreciate the kind note/i })).toBeInTheDocument();
  });

  it("keeps message requests separate until accepted and supports composing", async () => {
    const user = userEvent.setup();
    renderApp("/app");
    await screen.findByRole("heading", { name: "Campus conversations" });
    await user.click(screen.getByRole("link", { name: "Open Inbox" }));
    await user.click(screen.getByRole("button", { name: "Requests" }));
    await user.click(screen.getByRole("button", { name: /Maple Kite/ }));
    expect(await screen.findByText("Message request")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Accept/ }));
    expect(await screen.findByRole("textbox", { name: "Write a message" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Back to inbox list" }));
    await user.click(screen.getByRole("button", { name: "Compose message" }));
    const dialog = screen.getByRole("dialog", { name: /Compose/ });
    await user.click(within(dialog).getByRole("button", { name: /Orbit Fox/ }));
    expect(await screen.findByText("A quiet hello is a good place to start.")).toBeInTheDocument();
  });

  it("creates an entry and opens the saved reflection", async () => {
    const user = userEvent.setup();
    renderApp("/app/journal/new");

    await user.type(await screen.findByLabelText(/title/i), "First page");
    await user.type(screen.getByLabelText("Your entry"), "Today I made time to pause.");
    await user.type(screen.getByLabelText(/tags/i), "slow day, small joy");
    await user.click(screen.getByRole("button", { name: "Save entry" }));

    expect(await screen.findByRole("heading", { name: "First page" })).toBeInTheDocument();
    expect(screen.getByText("Today I made time to pause.")).toBeInTheDocument();
    expect(screen.getByText("slow day")).toBeInTheDocument();
  });

  it("filters history by mood and tag and clears the filters", async () => {
    const repository = new LocalJournalRepository(window.localStorage);
    await repository.saveEntry(entry);
    await repository.saveEntry({
      ...entry,
      id: "reflection-2",
      title: "An afternoon note",
      body: "A different reflection.",
      mood: "tired",
      tags: ["home"],
    });
    const user = userEvent.setup();
    renderApp("/app/journal");

    expect(await screen.findByRole("link", { name: "A quiet morning" })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Mood"), "great");
    await user.selectOptions(screen.getByLabelText("Tag"), "outside");
    expect(screen.getByRole("link", { name: "A quiet morning" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "An afternoon note" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("link", { name: "An afternoon note" })).toBeInTheDocument();
  });

  it("supports editing and deleting an entry", async () => {
    const repository = new LocalJournalRepository(window.localStorage);
    await repository.saveEntry(entry);
    const user = userEvent.setup();
    renderApp("/app/journal/reflection-1");

    await user.click(await screen.findByRole("link", { name: /edit entry/i }));
    const title = await screen.findByLabelText(/title/i);
    await user.clear(title);
    await user.type(title, "An updated morning");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("heading", { name: "An updated morning" })).toBeInTheDocument();

    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    await user.click(screen.getAllByRole("button", { name: "Delete" })[0]);
    expect(confirmSpy).toHaveBeenCalledOnce();
    expect(await screen.findByRole("heading", { name: "My journal" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "An updated morning" })).not.toBeInTheDocument();
  });

  it("saves a mood check-in and profile preferences", async () => {
    const user = userEvent.setup();
    renderApp("/app");
    await user.click(await screen.findByRole("button", { name: "Good" }));
    expect(await screen.findByText(/checked in as good today/i)).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Profile" }));
    await user.click(screen.getByRole("link", { name: /Journal & settings/i }));
    await user.type(await screen.findByLabelText("What should we call you?"), "Rin");
    await user.selectOptions(screen.getByLabelText("Appearance"), "dim");
    await user.click(screen.getByRole("button", { name: "Save preferences" }));
    expect(await screen.findByText("Preferences saved in this browser.")).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute("data-theme", "dim");
  });
});
