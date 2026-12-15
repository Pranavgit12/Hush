import { describe, expect, it } from "vitest";
import { defaults } from "./defaults.js";
import { clearState, loadState, persistState, STORAGE_KEY } from "./storage.js";

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    get: (key) => values.get(key),
  };
}

describe("local demo storage", () => {
  it("loads defaults without sharing mutable state", () => {
    const first = loadState(defaults, createStorage());
    first.profile.alias = "Changed locally";
    expect(loadState(defaults, createStorage()).profile.alias).toBe(defaults.profile.alias);
  });

  it("merges older saved state with newly introduced defaults", () => {
    const saved = { theme: "light", feed: [] };
    const state = loadState(defaults, createStorage({ [STORAGE_KEY]: JSON.stringify(saved) }));
    expect(state.theme).toBe("light");
    expect(state.feed).toEqual([]);
    expect(state.profile).toEqual(defaults.profile);
    expect(state.reminders).toEqual([]);
  });

  it("does not overwrite unreadable data and exposes the error", () => {
    const storage = createStorage({ [STORAGE_KEY]: "{" });
    expect(() => loadState(defaults, storage)).toThrow(/has not been overwritten/);
    expect(storage.get(STORAGE_KEY)).toBe("{");
  });

  it("persists and clears state using the prototype key", () => {
    const storage = createStorage();
    const state = loadState(defaults, storage);
    state.profile.alias = "Quiet Comet";
    persistState(state, storage);
    expect(loadState(defaults, storage).profile.alias).toBe("Quiet Comet");
    clearState(storage);
    expect(storage.get(STORAGE_KEY)).toBeUndefined();
  });
});
