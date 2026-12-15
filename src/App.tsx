import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { AuthExperience, GoogleAuthCallback } from "./components/auth/AuthExperience";
import { JournalProvider } from "./contexts/JournalContext";
import { HushThemeProvider } from "./contexts/HushThemeContext";
import { DashboardPage } from "./pages/DashboardPage";
import { EntryDetailPage } from "./pages/EntryDetailPage";
import { EntryEditorPage } from "./pages/EntryEditorPage";
import { JournalHistoryPage } from "./pages/JournalHistoryPage";
import { LandingPage } from "./pages/LandingPage";
import { SettingsPage } from "./pages/SettingsPage";
import { FeedPage } from "./pages/FeedPage";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/auth" element={<AuthExperience />} />
      <Route path="/auth/callback" element={<GoogleAuthCallback />} />
      <Route path="/app" element={<AppShell />}>
        <Route index element={<DashboardPage />} />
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
