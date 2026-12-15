import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { JournalProvider } from "./contexts/JournalContext";
import { DashboardPage } from "./pages/DashboardPage";
import { EntryDetailPage } from "./pages/EntryDetailPage";
import { EntryEditorPage } from "./pages/EntryEditorPage";
import { JournalHistoryPage } from "./pages/JournalHistoryPage";
import { LandingPage } from "./pages/LandingPage";
import { SettingsPage } from "./pages/SettingsPage";
import { DiscoveryProvider } from "./contexts/DiscoveryContext";
import { RoomsPage, SearchPage, ReelsPage, ProfilePage } from "./pages/DiscoveryPages";
import { InboxPage } from "./pages/InboxPage";
import { InboxProvider } from "./contexts/InboxContext";

export function AppRoutes() {
  return (
    <InboxProvider>
      <DiscoveryProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/app" element={<AppShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="room" element={<RoomsPage />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="reels" element={<ReelsPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="inbox" element={<InboxPage />} />
            <Route path="journal" element={<JournalHistoryPage />} />
            <Route path="journal/new" element={<EntryEditorPage />} />
            <Route path="journal/:entryId/edit" element={<EntryEditorPage />} />
            <Route path="journal/:entryId" element={<EntryDetailPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
          <Route path="*" element={<LandingPage />} />
        </Routes>
      </DiscoveryProvider>
    </InboxProvider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <JournalProvider>
        <AppRoutes />
      </JournalProvider>
    </BrowserRouter>
  );
}

function NotFoundPage() {
  return (
    <main className="not-found">
      <span className="eyebrow">A quiet detour</span>
      <h1 className="serif">This page isn’t here.</h1>
      <p>Let’s take you back to your journal.</p>
      <Link className="button" to="/app">Go to today</Link>
    </main>
  );
}
