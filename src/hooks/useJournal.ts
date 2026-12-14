import { useContext } from "react";
import { DEFAULT_PROFILE, type JournalData } from "../domain/journal";
import { JournalContext } from "../contexts/journal-context";

export function useJournal() {
  const context = useContext(JournalContext);
  if (!context) throw new Error("useJournal must be used inside JournalProvider.");
  return context;
}

export function useJournalData(): JournalData {
  const { data } = useJournal();
  if (!data) return { entries: [], checkIns: {}, profile: { ...DEFAULT_PROFILE } };
  return data;
}
