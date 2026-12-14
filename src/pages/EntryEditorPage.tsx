import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { EmptyState, PageHeading } from "../components/Ui";
import { useJournal } from "../hooks/useJournal";
import { todayISO, type JournalEntry, type MoodId } from "../domain/journal";

export function EntryEditorPage() {
  const { entryId } = useParams();
  const { data } = useJournal();
  const entry = data?.entries.find((item) => item.id === entryId);
  if (entryId && !entry) {
    return <EmptyState title="We couldn’t find that entry" message="It may have been removed from this browser." actionLabel="Back to journal" actionTo="/app/journal" icon="book" />;
  }
  return <EntryEditorForm key={entryId ?? "new"} entry={entry} />;
}

function EntryEditorForm({ entry }: { entry?: JournalEntry }) {
  const { saveEntry, saving } = useJournal();
  const navigate = useNavigate();
  const isEditing = Boolean(entry);
  const [title, setTitle] = useState(entry?.title ?? "");
  const [body, setBody] = useState(entry?.body ?? "");
  const [date, setDate] = useState(entry?.date ?? todayISO());
  const [mood, setMood] = useState<MoodId | "">(entry?.mood ?? "");
  const [tags, setTags] = useState(entry?.tags.join(", ") ?? "");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedBody = body.trim();
    if (!trimmedBody || !date) return;
    const now = new Date().toISOString();
    const savedEntry: JournalEntry = {
      id: entry?.id ?? (window.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`),
      title: title.trim(),
      body: trimmedBody,
      date,
      mood,
      tags: [...new Set(tags.split(",").map((tag) => tag.trim()).filter(Boolean))],
      createdAt: entry?.createdAt ?? now,
      updatedAt: now,
    };
    if (await saveEntry(savedEntry)) navigate(`/app/journal/${encodeURIComponent(savedEntry.id)}`);
  }

  return (
    <section>
      <PageHeading
        eyebrow={isEditing ? "A moment you saved" : "A moment for yourself"}
        title={isEditing ? "Edit your entry" : "New journal entry"}
        description="There’s no right way to write this. Start wherever you are."
      >
        <Link className="button button-outline" to={entry ? `/app/journal/${encodeURIComponent(entry.id)}` : "/app/journal"}><ArrowLeft size={16} />Cancel</Link>
      </PageHeading>
      <form className="surface editor-card" onSubmit={(event) => void handleSubmit(event)}>
        <div className="editor-grid">
          <div className="field editor-wide">
            <label htmlFor="entry-title">Title <span className="optional">(optional)</span></label>
            <input id="entry-title" maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Give this moment a name" />
          </div>
          <div className="field">
            <label htmlFor="entry-date">Date</label>
            <input id="entry-date" type="date" required value={date} onChange={(event) => setDate(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="entry-mood">Mood <span className="optional">(optional)</span></label>
            <select id="entry-mood" value={mood} onChange={(event) => setMood(event.target.value as MoodId | "")}>
              <option value="">No mood selected</option>
              <option value="great">☀️ Good</option>
              <option value="okay">🌤️ Okay</option>
              <option value="low">☁️ Low</option>
              <option value="tense">🌧️ Tense</option>
              <option value="tired">🌙 Tired</option>
            </select>
          </div>
          <div className="field editor-wide">
            <label htmlFor="entry-body">Your entry</label>
            <textarea id="entry-body" required maxLength={20000} value={body} onChange={(event) => setBody(event.target.value)} placeholder="Start wherever you are…" />
            <span className="field-hint">{body.length.toLocaleString()} / 20,000 characters</span>
          </div>
          <div className="field editor-wide">
            <label htmlFor="entry-tags">Tags <span className="optional">(optional, separated by commas)</span></label>
            <input id="entry-tags" maxLength={300} value={tags} onChange={(event) => setTags(event.target.value)} placeholder="work, little joys, weekend" />
          </div>
        </div>
        <div className="form-actions">
          <Link className="button button-outline" to={entry ? `/app/journal/${encodeURIComponent(entry.id)}` : "/app/journal"}>Cancel</Link>
          <button className="button" type="submit" disabled={saving}>{saving ? "Saving…" : isEditing ? "Save changes" : "Save entry"}</button>
        </div>
      </form>
    </section>
  );
}
