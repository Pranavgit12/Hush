import {
  DEFAULT_JOURNAL_DATA,
  isMoodId,
  type JournalData,
  type JournalEntry,
  type JournalProfile,
  type MoodId,
} from "../domain/journal";

export const JOURNAL_STORAGE_KEY = "hush:journal:v1";
export const LEGACY_STORAGE_KEY = "hushJournalDemo";

export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface JournalRepository {
  load(): Promise<JournalData>;
  saveEntry(entry: JournalEntry): Promise<JournalData>;
  deleteEntry(id: string): Promise<JournalData>;
  saveCheckIn(date: string, mood: MoodId): Promise<JournalData>;
  saveProfile(profile: JournalProfile): Promise<JournalData>;
  clear(): Promise<JournalData>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T12:00:00`).getTime());
}

function normalizeProfile(value: unknown): JournalProfile {
  if (!isRecord(value)) return { ...DEFAULT_JOURNAL_DATA.profile };
  return {
    name: typeof value.name === "string" ? value.name.slice(0, 60) : "",
    theme: value.theme === "dim" ? "dim" : "light",
    weekStart: value.weekStart === "sunday" ? "sunday" : "monday",
  };
}

function normalizeData(value: unknown): JournalData {
  if (!isRecord(value) || !Array.isArray(value.entries)) {
    throw new Error("Saved journal data has an invalid format. It was left unchanged.");
  }

  const entries = value.entries.map((item): JournalEntry => {
    if (!isRecord(item) || typeof item.id !== "string" || !item.id || typeof item.body !== "string" || !validDate(item.date)) {
      throw new Error("A saved entry is incomplete. Your saved data was left unchanged.");
    }

    const mood = item.mood === "" || item.mood === undefined ? "" : item.mood;
    if (mood !== "" && !isMoodId(mood)) {
      throw new Error("A saved entry has an unknown mood. Your saved data was left unchanged.");
    }
    if (item.tags !== undefined && (!Array.isArray(item.tags) || item.tags.some((tag) => typeof tag !== "string"))) {
      throw new Error("A saved entry has invalid tags. Your saved data was left unchanged.");
    }

    const updatedAt = typeof item.updatedAt === "string" ? item.updatedAt : `${item.date}T12:00:00.000Z`;
    return {
      id: item.id,
      title: typeof item.title === "string" ? item.title : "",
      body: item.body,
      date: item.date,
      mood,
      tags: Array.isArray(item.tags) ? [...new Set(item.tags as string[])] : [],
      createdAt: typeof item.createdAt === "string" ? item.createdAt : updatedAt,
      updatedAt,
    };
  });

  const checkIns: Record<string, MoodId> = {};
  if (isRecord(value.checkIns)) {
    for (const [date, mood] of Object.entries(value.checkIns)) {
      if (validDate(date) && isMoodId(mood)) checkIns[date] = mood;
    }
  }

  return {
    entries,
    checkIns,
    profile: normalizeProfile(value.profile),
  };
}

export class LocalJournalRepository implements JournalRepository {
  constructor(private readonly storage: StoragePort = window.localStorage) {}

  async load(): Promise<JournalData> {
    return this.readData();
  }

  async saveEntry(entry: JournalEntry): Promise<JournalData> {
    const data = this.readData();
    const exists = data.entries.some((item) => item.id === entry.id);
    data.entries = exists
      ? data.entries.map((item) => item.id === entry.id ? entry : item)
      : [...data.entries, entry];
    return this.write(data);
  }

  async deleteEntry(id: string): Promise<JournalData> {
    const data = this.readData();
    data.entries = data.entries.filter((entry) => entry.id !== id);
    return this.write(data);
  }

  async saveCheckIn(date: string, mood: MoodId): Promise<JournalData> {
    const data = this.readData();
    data.checkIns[date] = mood;
    return this.write(data);
  }

  async saveProfile(profile: JournalProfile): Promise<JournalData> {
    const data = this.readData();
    data.profile = { ...profile };
    return this.write(data);
  }

  async clear(): Promise<JournalData> {
    this.storage.removeItem(JOURNAL_STORAGE_KEY);
    this.storage.removeItem(LEGACY_STORAGE_KEY);
    return structuredClone(DEFAULT_JOURNAL_DATA);
  }

  private readData(): JournalData {
    const current = this.storage.getItem(JOURNAL_STORAGE_KEY);
    if (current !== null) return normalizeData(JSON.parse(current) as unknown);

    const legacy = this.storage.getItem(LEGACY_STORAGE_KEY);
    if (legacy === null) return structuredClone(DEFAULT_JOURNAL_DATA);

    const migrated = normalizeData(JSON.parse(legacy) as unknown);
    this.storage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(migrated));
    return migrated;
  }

  private write(data: JournalData): JournalData {
    const snapshot = structuredClone(data);
    this.storage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(snapshot));
    return snapshot;
  }
}
