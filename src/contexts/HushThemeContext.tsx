import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { HushThemeContext, type ActiveTheme, type HushThemePreference } from "./hush-theme-context";

const STORAGE_KEY = "hush:theme:v1";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function readPreference(): HushThemePreference {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") return stored;
  } catch {
    return "system";
  }
  return "system";
}

function getMediaQuery(): MediaQueryList | null {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return null;
  try {
    return window.matchMedia(DARK_QUERY);
  } catch {
    return null;
  }
}

function getSystemTheme(): ActiveTheme {
  const media = getMediaQuery();
  if (!media) return "dark";
  return media.matches ? "dark" : "light";
}

export function HushThemeProvider({ children }: PropsWithChildren) {
  const [preference, setPreferenceState] = useState<HushThemePreference>(readPreference);
  const [systemTheme, setSystemTheme] = useState<ActiveTheme>(getSystemTheme);
  const [saveError, setSaveError] = useState("");
  const activeTheme = preference === "system" ? systemTheme : preference;

  const setPreference = useCallback((nextPreference: HushThemePreference) => {
    if (nextPreference !== "system" && nextPreference !== "light" && nextPreference !== "dark") return;
    setPreferenceState(nextPreference);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextPreference);
      setSaveError("");
    } catch {
      setSaveError("Your theme changed, but this browser couldn’t save the preference.");
    }
  }, []);

  useEffect(() => {
    const media = getMediaQuery();
    if (!media) return;
    const updateSystemTheme = (event: MediaQueryListEvent) => setSystemTheme(event.matches ? "dark" : "light");
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", updateSystemTheme);
      return () => media.removeEventListener("change", updateSystemTheme);
    }
    media.addListener(updateSystemTheme);
    return () => media.removeListener(updateSystemTheme);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.hushTheme = activeTheme;
    root.style.colorScheme = activeTheme;
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute(
      "content",
      activeTheme === "dark" ? "#080808" : "#f5f4f0",
    );
  }, [activeTheme]);

  const value = useMemo(() => ({ preference, activeTheme, setPreference, saveError }), [activeTheme, preference, saveError, setPreference]);
  return <HushThemeContext.Provider value={value}>{children}</HushThemeContext.Provider>;
}
