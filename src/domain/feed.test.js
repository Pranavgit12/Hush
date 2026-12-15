import { describe, expect, it } from "vitest";
import { defaults } from "../data/defaults.js";
import { selectFeedItems } from "./feed.js";

describe("feed filtering", () => {
  it("keeps the existing newest-first order for Latest", () => {
    const results = selectFeedItems(defaults.feed, "latest", "");
    expect(results.map((item) => item.id)).toEqual(defaults.feed.map((item) => item.id));
  });

  it("filters by type and searches across post text case-insensitively", () => {
    expect(selectFeedItems(defaults.feed, "question", "").map((item) => item.id)).toEqual(["post-2"]);
    expect(selectFeedItems(defaults.feed, "all", "FINAL YEAR").map((item) => item.id)).toEqual(["post-1"]);
  });
});
