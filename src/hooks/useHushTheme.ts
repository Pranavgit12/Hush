import { useContext } from "react";
import { HushThemeContext } from "../contexts/hush-theme-context";

export function useHushTheme() {
  return useContext(HushThemeContext);
}
