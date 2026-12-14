import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import type { JournalData, JournalEntry, JournalProfile, MoodId } from "../domain/journal";
import {
  JOURNAL_STORAGE_KEY,
  LocalJournalRepository,
  type JournalRepository,
} from "../data/journalRepository";
import { JournalContext, type JournalContextValue } from "./journal-context";

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong while saving your journal.";
}

export function JournalProvider({
  children,
  repository,
}: PropsWithChildren<{ repository?: JournalRepository }>) {
  const [store] = useState(() => repository ?? new LocalJournalRepository());
  const [data, setData] = useState<JournalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await store.load());
    } catch (loadError) {
      setError(messageFrom(loadError));
    } finally {
      setLoading(false);
    }
  }, [store]);

  useEffect(() => {
    let active = true;
    store.load().then((loadedData) => {
      if (!active) return;
      setData(loadedData);
      setError(null);
    }).catch((loadError: unknown) => {
      if (active) setError(messageFrom(loadError));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [store]);

  useEffect(() => {
    if (!data) return;
    document.documentElement.dataset.theme = data.profile.theme;
  }, [data]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === JOURNAL_STORAGE_KEY || event.key === null) void reload();
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [reload]);

  const mutate = useCallback(async (
    operation: () => Promise<JournalData>,
    successMessage: string,
  ): Promise<boolean> => {
    setSaving(true);
    setError(null);
    try {
      setData(await operation());
      setNotice(successMessage);
      return true;
    } catch (saveError) {
      setError(messageFrom(saveError));
      setNotice(null);
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  const saveEntry = useCallback((entry: JournalEntry) => (
    mutate(() => store.saveEntry(entry), "Entry saved in this browser.")
  ), [mutate, store]);

  const deleteEntry = useCallback((id: string) => (
    mutate(() => store.deleteEntry(id), "Entry deleted from this browser.")
  ), [mutate, store]);

  const saveCheckIn = useCallback((date: string, mood: MoodId) => (
    mutate(() => store.saveCheckIn(date, mood), "Mood check-in saved in this browser.")
  ), [mutate, store]);

  const saveProfile = useCallback((profile: JournalProfile) => (
    mutate(() => store.saveProfile(profile), "Preferences saved in this browser.")
  ), [mutate, store]);

  const clearJournal = useCallback(() => (
    mutate(() => store.clear(), "Local demo data cleared.")
  ), [mutate, store]);

  const clearNotice = useCallback(() => {
    setNotice(null);
    setError(null);
  }, []);

  const value = useMemo<JournalContextValue>(() => ({
    data,
    loading,
    saving,
    error,
    notice,
    clearNotice,
    reload,
    saveEntry,
    deleteEntry,
    saveCheckIn,
    saveProfile,
    clearJournal,
  }), [
    data,
    loading,
    saving,
    error,
    notice,
    clearNotice,
    reload,
    saveEntry,
    deleteEntry,
    saveCheckIn,
    saveProfile,
    clearJournal,
  ]);

  return <JournalContext.Provider value={value}>{children}</JournalContext.Provider>;
}
