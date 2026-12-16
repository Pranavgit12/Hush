import { Moon, Sun } from "lucide-react";
import { useHushTheme } from "../hooks/useHushTheme";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { activeTheme, setPreference, saveError } = useHushTheme();
  const nextTheme = activeTheme === "dark" ? "light" : "dark";
  const label = `Switch to ${nextTheme} theme`;

  return (
    <span className={`theme-toggle-wrap${className ? ` ${className}` : ""}`}>
      <button
        type="button"
        className="theme-toggle"
        aria-label={label}
        title={label}
        onClick={() => setPreference(nextTheme)}
      >
        {activeTheme === "dark" ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
      </button>
      {saveError && (
        <span className="theme-save-error" role="status">
          {saveError}
        </span>
      )}
    </span>
  );
}
