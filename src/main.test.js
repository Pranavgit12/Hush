import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const page = readFileSync(resolve(process.cwd(), "hush.html"), "utf8");
const pageBody = page.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1];

let testIndex = 0;

beforeAll(async () => {
  if (!pageBody) throw new Error("Could not read the app body from index.html.");
  document.body.innerHTML = pageBody.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  document.body.dataset.theme = "dark";
  localStorage.setItem("hushPrototype", "{");
  Object.defineProperty(window, "scrollTo", { value: vi.fn(), configurable: true });
  await import("./main.js");
});

beforeEach(() => {
  vi.useRealTimers();
  if (testIndex++ === 0) return;
  document.querySelector('[data-route="profile"]').click();
  document.querySelector('[data-profile-panel="reset"]').click();
  document.querySelector("#confirmReset").click();
  document.querySelector('[data-route="home"]').click();
  document.querySelector("#toastWrap").replaceChildren();
});

describe("HUSH frontend interactions", () => {
  it("preserves unreadable browser data and tells the user", () => {
    expect(document.querySelector("#toastWrap").textContent).toContain("Saved HUSH data is unreadable");
    expect(localStorage.getItem("hushPrototype")).toBe("{");
  });

  it("filters Q&A to unanswered questions", () => {
    document.querySelector('[data-route="qa"]').click();
    expect(document.querySelectorAll(".question-card")).toHaveLength(3);
    document.querySelector("[data-filter-unanswered]").click();
    expect(document.querySelectorAll(".question-card")).toHaveLength(1);
    expect(document.querySelector(".question-card h2").textContent).toContain("change my major");
  });

  it("keeps composer text while changing its type", () => {
    document.querySelector('[data-open-compose="post"]').click();
    document.querySelector("#composeHeadline").value = "A thought";
    document.querySelector("#composeBody").value = "Some context";
    document.querySelector('[data-compose-type="question"]').click();
    expect(document.querySelector("#composeHeadline").value).toBe("A thought");
    expect(document.querySelector("#composeBody").value).toBe("Some context");
    expect(document.querySelector("#composeTitle").textContent).toBe("Anonymous question");
  });

  it("requires simulated host approval and clearly labels audio as a preview", async () => {
    vi.useFakeTimers();
    document.querySelector('[data-join-room="room-1"]').click();
    document.querySelector('[data-room-action="mic"]').click();
    expect(document.querySelector("#toastWrap").textContent).toContain("wait for host approval");
    document.querySelector('[data-room-action="hand"]').click();
    await vi.advanceTimersByTimeAsync(2200);
    document.querySelector('[data-room-action="mic"]').click();
    expect(document.querySelector("#roomStageDesc").textContent).toContain("no audio is transmitted");
  });

  it("copies a usable local post link instead of claiming unsupported sharing", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    document.querySelector("[data-share]").click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    expect(writeText.mock.calls[0][0]).toContain("#post=post-1");
    expect(document.querySelector("#toastWrap").textContent).toContain("Post link copied");
  });

});
