import { Clapperboard, House, Mail, Moon, Search, Sun, UsersRound, UserRound, Monitor, Check } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { useJournal } from "../hooks/useJournal";
import { Brand } from "./Brand";
import { JournalStatus, LoadingState } from "./Ui";

type Appearance = "dark" | "light" | "system";
const appearanceStorageKey = "hush:appearance";

const navigation = [
  { to: "/app", label: "Home", icon: House, end: true },
  { to: "/app/room", label: "Room", icon: UsersRound, end: false },
  { to: "/app/search", label: "Search", icon: Search, end: false },
  { to: "/app/reels", label: "Reels", icon: Clapperboard, end: false },
  { to: "/app/profile", label: "Profile", icon: UserRound, end: false },
];

export function AppShell() {
  const { data, loading } = useJournal();
  const [appearance, setAppearance] = useState<Appearance>(readAppearance);
  const [modeOpen, setModeOpen] = useState(false);
  const modeRef = useRef<HTMLDivElement>(null);
  const modeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(appearanceStorageKey, appearance);
    } catch {
      // The selected mode remains active for this session if storage is unavailable.
    }
  }, [appearance]);

  useEffect(() => {
    if (!modeOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !modeRef.current?.contains(event.target)) setModeOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setModeOpen(false);
        modeButtonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [modeOpen]);

  if (loading) return <LoadingState />;
  if (!data) {
    return (
      <main className="load-error">
        <span className="brand error-wordmark">hush</span>
        <h1 className="serif">We couldn’t open your journal</h1>
        <p>Your saved browser data has not been changed. Try again, or check whether this browser allows local storage.</p>
        <button className="button" type="button" onClick={() => window.location.reload()}>Try again</button>
      </main>
    );
  }

  const name = data.profile.name.trim();
  return (
    <div className="hush-app" data-mode={appearance}>
      <header className="hush-header">
        <span className="header-side-note">A quieter kind of social</span>
        <Brand />
        <div className="header-actions">
          <NavLink aria-label="Open Inbox" className={({ isActive }) => `header-inbox glass-control${isActive ? " active" : ""}`} title="Inbox" to="/app/inbox">
            <Mail size={17} strokeWidth={1.8} aria-hidden="true" />
          </NavLink>
          <div className="mode-control" ref={modeRef}>
            <button
              aria-expanded={modeOpen}
              aria-haspopup="menu"
              className="mode-trigger glass-control"
              onClick={() => setModeOpen((open) => !open)}
              ref={modeButtonRef}
              type="button"
            >
              {appearance === "light" ? <Sun size={16} aria-hidden="true" /> : appearance === "system" ? <Monitor size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
              <span>Mode</span>
            </button>
            {modeOpen && (
              <div className="mode-menu glass-panel" role="menu" aria-label="Appearance mode">
                {([
                  { id: "dark", label: "Dark", icon: Moon },
                  { id: "light", label: "Light", icon: Sun },
                  { id: "system", label: "System", icon: Monitor },
                ] as const).map(({ id, label, icon: Icon }) => (
                  <button
                    aria-checked={appearance === id}
                    className="mode-option"
                    key={id}
                    onClick={() => { setAppearance(id); setModeOpen(false); }}
                    role="menuitemradio"
                    type="button"
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span>{label}</span>
                    {appearance === id && <Check size={15} aria-hidden="true" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>
      <main className="hush-content">
        <JournalStatus />
        <Outlet />
      </main>
      <nav className="floating-nav glass-panel" aria-label="Main navigation">
        <Navigation />
      </nav>
      {name && <span className="visually-hidden" aria-live="polite">Signed in as {name}</span>}
    </div>
  );
}

function Navigation() {
  return (
    <div className="nav-list">
      {navigation.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
          to={to}
          end={end}
          key={to}
        >
          <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
    </div>
  );
}

function readAppearance(): Appearance {
  try {
    const saved = window.localStorage.getItem(appearanceStorageKey);
    if (saved === "dark" || saved === "light" || saved === "system") return saved;
  } catch {
    return "dark";
  }
  return "dark";
}
