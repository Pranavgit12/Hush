import { createContext } from "react";

export type HushThemePreference = "system" | "light" | "dark";
export type ActiveTheme = Exclude<HushThemePreference, "system">;

export type ThemeContextValue = {
  preference: HushThemePreference;
  activeTheme: ActiveTheme;
  setPreference: (preference: HushThemePreference) => void;
  saveError: string;
};

export const HushThemeContext = createContext<ThemeContextValue>({
  preference: "system",
  activeTheme: "dark",
  setPreference: () => undefined,
  saveError: "",
});
