import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { HushThemeContext, type ActiveTheme, type HushThemePreference } from "./hush-theme-context";

const STORAGE_KEY = "hush:theme:v1";

function readPreference(): HushThemePreference {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") return stored;
  } catch {
    return "system";
  }
  return "system";
}

function getSystemTheme(): ActiveTheme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function HushThemeProvider({ children }: PropsWithChildren) {
  const [preference, setPreferenceState] = useState(readPreference);
  const [systemTheme, setSystemTheme] = useState<ActiveTheme>(getSystemTheme);
  const [saveError, setSaveError] = useState("");
  const activeTheme = preference === "system" ? systemTheme : preference;

  const setPreference = useCallback((nextPreference: HushThemePreference) => {
    setPreferenceState(nextPreference);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextPreference);
      setSaveError("");
    } catch {
      setSaveError("Your theme changed, but this browser couldn’t save the preference.");
    }
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const updateSystemTheme = (event: MediaQueryListEvent) => setSystemTheme(event.matches ? "dark" : "light");
    media.addEventListener("change", updateSystemTheme);
    return () => media.removeEventListener("change", updateSystemTheme);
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
