export const MOODS = [
  { id: "great", label: "Good", emoji: "☀️" },
  { id: "okay", label: "Okay", emoji: "🌤️" },
  { id: "low", label: "Low", emoji: "☁️" },
  { id: "tense", label: "Tense", emoji: "🌧️" },
  { id: "tired", label: "Tired", emoji: "🌙" },
] as const;

export type MoodId = (typeof MOODS)[number]["id"];
export type ThemePreference = "light" | "dim";
export type WeekStart = "monday" | "sunday";

export interface JournalEntry {
  id: string;
  title: string;
  body: string;
  date: string;
  mood: MoodId | "";
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface JournalProfile {
  name: string;
  theme: ThemePreference;
  weekStart: WeekStart;
}

export interface JournalData {
  entries: JournalEntry[];
  checkIns: Record<string, MoodId>;
  profile: JournalProfile;
}

export const DEFAULT_PROFILE: JournalProfile = {
  name: "",
  theme: "light",
  weekStart: "monday",
};

export const DEFAULT_JOURNAL_DATA: JournalData = {
  entries: [],
  checkIns: {},
  profile: DEFAULT_PROFILE,
};

export function isMoodId(value: unknown): value is MoodId {
  return MOODS.some((mood) => mood.id === value);
}

export function getMood(id: string | undefined) {
  return MOODS.find((mood) => mood.id === id);
}

export function todayISO(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function formatDate(value: string, options?: Intl.DateTimeFormatOptions): string {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, options ?? {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function sortEntries(entries: JournalEntry[]): JournalEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
}
