import { createContext } from "react";
import type { JournalData, JournalEntry, JournalProfile, MoodId } from "../domain/journal";

export interface JournalContextValue {
  data: JournalData | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  notice: string | null;
  clearNotice(): void;
  reload(): Promise<void>;
  saveEntry(entry: JournalEntry): Promise<boolean>;
  deleteEntry(id: string): Promise<boolean>;
  saveCheckIn(date: string, mood: MoodId): Promise<boolean>;
  saveProfile(profile: JournalProfile): Promise<boolean>;
  clearJournal(): Promise<boolean>;
}

export const JournalContext = createContext<JournalContextValue | null>(null);
