import { BookOpen, CalendarDays, Settings, PenLine } from "lucide-react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useJournal } from "../hooks/useJournal";
import { Brand } from "./Brand";
import { DemoDisclosure, JournalStatus, LoadingState } from "./Ui";

const navigation = [
  { to: "/app", label: "Today", icon: CalendarDays, end: true },
  { to: "/app/journal", label: "My journal", icon: BookOpen, end: false },
  { to: "/app/settings", label: "Settings", icon: Settings, end: false },
];

export function AppShell() {
  const { data, loading } = useJournal();
  const location = useLocation();

  if (loading) return <LoadingState />;
  if (!data) {
    return (
      <main className="load-error">
        <span className="brand-mark" aria-hidden="true">h</span>
        <h1 className="serif">We couldn’t open your journal</h1>
        <p>Your saved browser data has not been changed. Try again, or check whether this browser allows local storage.</p>
        <button className="button" type="button" onClick={() => window.location.reload()}>Try again</button>
      </main>
    );
  }

  const name = data.profile.name.trim();
  const activePage = location.pathname.startsWith("/app/settings") ? "settings" : location.pathname.includes("/journal") ? "journal" : "today";

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Main navigation">
        <Brand />
        <p className="nav-label">Your space</p>
        <nav aria-label="Your pages"><Navigation /></nav>
        <div className="sidebar-bottom">
          <DemoDisclosure compact />
          <div className="user-row">
            <span className="avatar" aria-hidden="true">{name ? name.charAt(0).toUpperCase() : "Y"}</span>
            <span><strong>{name || "Your journal"}</strong><small>Personal space</small></span>
          </div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <Brand />
          <span className="topbar-date">{new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date())}</span>
          <div className="topbar-actions">
            {name && <span className="topbar-greeting">Hello, {name}</span>}
            <NavLink className="button button-small" to="/app/journal/new"><PenLine size={17} aria-hidden="true" />Write an entry</NavLink>
          </div>
        </header>
        <main className="page">
          <JournalStatus />
          {loading ? <LoadingState /> : <Outlet />}
        </main>
      </div>
      <nav className="mobile-nav" aria-label="Main navigation">
        <Navigation activePage={activePage} />
        <NavLink className="mobile-create" to="/app/journal/new" aria-label="Write an entry"><PenLine size={21} /></NavLink>
      </nav>
    </div>
  );
}

function Navigation({ activePage }: { activePage?: string }) {
  return (
    <div className="nav-list">
      {navigation.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
          to={to}
          end={end}
          key={to}
          aria-current={activePage ? (activePage === label.toLowerCase().replace("my ", "") ? "page" : undefined) : undefined}
        >
          <Icon size={19} aria-hidden="true" />{label}
        </NavLink>
      ))}
    </div>
  );
}
