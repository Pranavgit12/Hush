import { useState, type FormEvent } from "react";
import { Download, Trash2 } from "lucide-react";
import { DemoDisclosure, PageHeading } from "../components/Ui";
import { useJournal } from "../hooks/useJournal";
import { sortEntries, type JournalProfile, type ThemePreference, type WeekStart } from "../domain/journal";

export function SettingsPage() {
  const { data } = useJournal();
  if (!data) return null;
  const formKey = `${data.profile.name}|${data.profile.theme}|${data.profile.weekStart}`;
  return <SettingsForm key={formKey} profile={data.profile} entries={data.entries} />;
}

function SettingsForm({ profile, entries }: {
  profile: JournalProfile;
  entries: ReturnType<typeof sortEntries>;
}) {
  const { saveProfile, clearJournal, saving } = useJournal();
  const [name, setName] = useState(profile.name);
  const [theme, setTheme] = useState<ThemePreference>(profile.theme);
  const [weekStart, setWeekStart] = useState<WeekStart>(profile.weekStart);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const profile: JournalProfile = { name: name.trim(), theme, weekStart };
    await saveProfile(profile);
  }

  function exportEntries() {
    const contents = JSON.stringify({ exportedAt: new Date().toISOString(), entries: sortEntries(entries) }, null, 2);
    const url = URL.createObjectURL(new Blob([contents], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `hush-journal-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  async function handleClear() {
    if (!window.confirm("Permanently clear all Hush entries, check-ins, and preferences stored by this demo in this browser?")) return;
    await clearJournal();
  }

  return (
    <section>
      <PageHeading eyebrow="Make it yours" title="Profile & settings" description="A few small preferences for your journaling space." />
      <div className="settings-layout">
        <form className="surface settings-card" onSubmit={(event) => void handleSave(event)}>
          <div className="editor-grid">
            <div className="field editor-wide">
              <label htmlFor="profile-name">What should we call you?</label>
              <input id="profile-name" autoComplete="nickname" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name or nickname" />
            </div>
            <div className="field">
              <label htmlFor="profile-theme">Appearance</label>
              <select id="profile-theme" value={theme} onChange={(event) => setTheme(event.target.value as ThemePreference)}>
                <option value="light">Soft light</option>
                <option value="dim">Evening dim</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="profile-week-start">Week begins on</label>
              <select id="profile-week-start" value={weekStart} onChange={(event) => setWeekStart(event.target.value as WeekStart)}>
                <option value="monday">Monday</option>
                <option value="sunday">Sunday</option>
              </select>
            </div>
          </div>
          <div className="form-actions"><button className="button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save preferences"}</button></div>
        </form>
        <DemoDisclosure />
        <section className="surface data-actions" aria-labelledby="data-actions-title">
          <h2 id="data-actions-title">Your data</h2>
          <p>Export a copy of entries or remove the local demo data stored in this browser.</p>
          <div className="data-action-buttons">
            <button className="button button-outline" type="button" onClick={exportEntries}><Download size={17} />Export entries</button>
            <button className="button button-danger" type="button" onClick={() => void handleClear()} disabled={saving}><Trash2 size={17} />Clear local data</button>
          </div>
        </section>
      </div>
    </section>
  );
}
