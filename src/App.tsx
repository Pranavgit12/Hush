import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { JournalProvider } from "./contexts/JournalContext";
import { HushThemeProvider } from "./contexts/HushThemeContext";
import { DashboardPage } from "./legacy-pages/DashboardPage";
import { EntryDetailPage } from "./legacy-pages/EntryDetailPage";
import { EntryEditorPage } from "./legacy-pages/EntryEditorPage";
import { JournalHistoryPage } from "./legacy-pages/JournalHistoryPage";
import { LandingPage } from "./legacy-pages/LandingPage";
import { SettingsPage } from "./legacy-pages/SettingsPage";
import { FeedPage } from "./legacy-pages/FeedPage";
import { InboxPage } from "./legacy-pages/InboxPage";
import { DiscoveryProvider } from "./contexts/DiscoveryContext";
import { InboxProvider } from "./contexts/InboxContext";
import { RoomsPage, SearchPage, ReelsPage, ProfilePage } from "./legacy-pages/DiscoveryPages";

export function AppRoutes() {
  return (
    <DiscoveryProvider>
      <InboxProvider>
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
          <Route path="/feed" element={<FeedPage />} />
          <Route path="*" element={<LandingPage />} />
        </Routes>
      </InboxProvider>
    </DiscoveryProvider>
  );
}

export function App() {
  return (
    <HushThemeProvider>
      <BrowserRouter>
        <JournalProvider>
          <AppRoutes />
        </JournalProvider>
      </BrowserRouter>
    </HushThemeProvider>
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
