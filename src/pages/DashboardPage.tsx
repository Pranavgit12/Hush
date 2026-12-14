import { ArrowRight, PenLine } from "lucide-react";
import { Link } from "react-router-dom";
import { EntryList } from "../components/Ui";
import { MoodSelector } from "../components/MoodSelector";
import { useJournal } from "../hooks/useJournal";
import { formatDate, getMood, sortEntries, todayISO } from "../domain/journal";

export function DashboardPage() {
  const { data, saveCheckIn, saving } = useJournal();
  if (!data) return null;

  const today = todayISO();
  const selectedMood = data.checkIns[today];
  const name = data.profile.name.trim();
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  const offset = data.profile.weekStart === "sunday" ? weekStart.getDay() : (weekStart.getDay() + 6) % 7;
  weekStart.setDate(weekStart.getDate() - offset);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    const dateKey = todayISO(date);
    return {
      dateKey,
      label: new Intl.DateTimeFormat(undefined, { weekday: "narrow" }).format(date),
      active: data.entries.some((entry) => entry.date === dateKey),
      accessibleDate: formatDate(dateKey, { weekday: "long", month: "long", day: "numeric" }),
    };
  });
  const mood = getMood(selectedMood);

  return (
    <section>
      <div className="welcome">
        <span className="eyebrow">{new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date())}</span>
        <h1 className="serif">Good to see you{name ? `, ${name}` : ""}.</h1>
        <p>Take a breath. What would you like to make space for today?</p>
      </div>
      <div className="dashboard-grid">
        <div className="content-stack">
          <section className="surface mood-card" aria-labelledby="mood-checkin-title">
            <div className="card-title-row">
              <div><h2 id="mood-checkin-title">A moment to check in</h2><p>How are you feeling right now?</p></div>
              <span className="soft-symbol" aria-hidden="true">☼</span>
            </div>
            <MoodSelector
              value={selectedMood}
              onChange={(value) => void saveCheckIn(today, value)}
            />
            <p className="mood-status" aria-live="polite">
              {mood ? `Checked in as ${mood.label.toLowerCase()} today. You can change this anytime.` : "Choose a mood whenever you feel like checking in."}
            </p>
            {saving && <span className="subtle-status" role="status">Saving your check-in…</span>}
          </section>

          <section className="surface write-prompt">
            <div><h2 className="serif">A thought on your mind?</h2><p>It doesn’t have to be polished. Just yours.</p></div>
            <Link className="button" to="/app/journal/new"><PenLine size={17} aria-hidden="true" />Write an entry</Link>
          </section>

          <section className="surface recent-card">
            <div className="section-heading"><h2>Recent reflections</h2><Link className="text-link" to="/app/journal">See all <ArrowRight size={15} /></Link></div>
            <EntryList
              entries={sortEntries(data.entries).slice(0, 4)}
              emptyTitle="Your first page is waiting"
              emptyMessage="There’s no right thing to write. A small moment is a lovely place to start."
            />
          </section>
        </div>

        <aside className="content-stack">
          <section className="surface activity-card" aria-labelledby="activity-title">
            <span className="eyebrow">Your writing</span>
            <h2 id="activity-title">A little at a time</h2>
            <p className="activity-number serif">{data.entries.length}</p>
            <p className="activity-caption">{data.entries.length === 1 ? "entry in your journal" : "entries in your journal"}</p>
            <div className="week-activity" aria-label="Writing activity this week">
              {days.map((day) => (
                <div className="activity-day" aria-label={`${day.accessibleDate}: ${day.active ? "entry written" : "no entry"}`} key={day.dateKey}>
                  <span>{day.label}</span><i className={day.active ? "written" : ""} aria-hidden="true" />
                </div>
              ))}
            </div>
          </section>
          <section className="surface gentle-reminder">
            <span className="eyebrow">A gentle reminder</span>
            <h2 className="serif">“You don’t have to have it all figured out to begin.”</h2>
            <p>A blank page is just a place to start. Take it at your own pace.</p>
          </section>
        </aside>
      </div>
    </section>
  );
}
