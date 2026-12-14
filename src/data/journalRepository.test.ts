import { beforeEach, describe, expect, it } from "vitest";
import {
  JOURNAL_STORAGE_KEY,
  LEGACY_STORAGE_KEY,
  LocalJournalRepository,
  type StoragePort,
} from "./journalRepository";
import type { JournalEntry } from "../domain/journal";

class MemoryStorage implements StoragePort {
  private readonly values = new Map<string, string>();

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }

  removeItem(key: string) {
    this.values.delete(key);
  }
}

const sampleEntry: JournalEntry = {
  id: "entry-1",
  title: "A small win",
  body: "I made time to rest.",
  date: "2026-12-14",
  mood: "okay",
  tags: ["rest"],
  createdAt: "2026-12-14T10:00:00.000Z",
  updatedAt: "2026-12-14T10:00:00.000Z",
};

describe("LocalJournalRepository", () => {
  let storage: MemoryStorage;
  let repository: LocalJournalRepository;

  beforeEach(() => {
    storage = new MemoryStorage();
    repository = new LocalJournalRepository(storage);
  });

  it("starts with an empty journal", async () => {
    await expect(repository.load()).resolves.toMatchObject({
      entries: [],
      checkIns: {},
      profile: { name: "", theme: "light", weekStart: "monday" },
    });
  });

  it("migrates the previous Hush demo data without deleting its source", async () => {
    storage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({
      entries: [{ id: "old-1", title: "Old note", body: "Kept on this device", date: "2026-12-13", mood: "great", tags: ["old"], updatedAt: "2026-12-13T12:00:00.000Z" }],
      checkIns: { "2026-12-14": "tired" },
      profile: { name: "Rin", theme: "dim", weekStart: "sunday" },
    }));

    const data = await repository.load();

    expect(data.entries[0]).toMatchObject({ title: "Old note", createdAt: "2026-12-13T12:00:00.000Z" });
    expect(data.checkIns["2026-12-14"]).toBe("tired");
    expect(data.profile).toEqual({ name: "Rin", theme: "dim", weekStart: "sunday" });
    expect(storage.getItem(JOURNAL_STORAGE_KEY)).not.toBeNull();
    expect(storage.getItem(LEGACY_STORAGE_KEY)).not.toBeNull();
  });

  it("creates, updates, and deletes entries by id", async () => {
    await repository.saveEntry(sampleEntry);
    await repository.saveEntry({ ...sampleEntry, title: "Updated" });
    expect((await repository.load()).entries).toHaveLength(1);
    expect((await repository.load()).entries[0].title).toBe("Updated");

    await repository.deleteEntry(sampleEntry.id);
    expect((await repository.load()).entries).toHaveLength(0);
  });

  it("does not overwrite malformed saved data", async () => {
    const malformed = "{not valid json";
    storage.setItem(JOURNAL_STORAGE_KEY, malformed);

    await expect(repository.load()).rejects.toThrow();
    expect(storage.getItem(JOURNAL_STORAGE_KEY)).toBe(malformed);
  });

  it("persists mood check-ins and profile preferences", async () => {
    await repository.saveCheckIn("2026-12-14", "great");
    await repository.saveProfile({ name: "Rin", theme: "dim", weekStart: "sunday" });
    const data = await repository.load();

    expect(data.checkIns["2026-12-14"]).toBe("great");
    expect(data.profile).toEqual({ name: "Rin", theme: "dim", weekStart: "sunday" });
  });
});
