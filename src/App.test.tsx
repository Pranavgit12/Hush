import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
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

describe("Hush journal flows", () => {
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

    await user.click(screen.getAllByRole("link", { name: "Settings" })[0]);
    await user.type(await screen.findByLabelText("What should we call you?"), "Rin");
    await user.selectOptions(screen.getByLabelText("Appearance"), "dim");
    await user.click(screen.getByRole("button", { name: "Save preferences" }));
    expect(await screen.findByText("Preferences saved in this browser.")).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute("data-theme", "dim");
  });
});
