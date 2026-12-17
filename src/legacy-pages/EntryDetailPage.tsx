import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { EmptyState, PageHeading } from "../components/Ui";
import { useJournal } from "../hooks/useJournal";
import { formatDate, getMood } from "../domain/journal";

export function EntryDetailPage() {
  const { entryId } = useParams();
  const { data, deleteEntry, saving } = useJournal();
  const navigate = useNavigate();
  const entry = data?.entries.find((item) => item.id === entryId);
  if (!entry) {
    return <EmptyState title="We couldn’t find that entry" message="It may have been removed from this browser." actionLabel="Back to journal" actionTo="/app/journal" icon="book" />;
  }

  const savedEntryId = entry.id;
  const mood = getMood(entry.mood);
  async function handleDelete() {
    if (!window.confirm("Delete this journal entry from this browser? This cannot be undone.")) return;
    if (await deleteEntry(savedEntryId)) navigate("/app/journal");
  }

  return (
    <section>
      <PageHeading eyebrow="A moment you saved" title="Your reflection">
        <Link className="button button-outline" to="/app/journal"><ArrowLeft size={16} />Back to journal</Link>
      </PageHeading>
      <article className="surface detail-card">
        <div className="detail-meta">
          <time dateTime={entry.date}>{formatDate(entry.date, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</time>
          {mood && <span>{mood.emoji} {mood.label}</span>}
        </div>
        <h2 className="serif detail-title">{entry.title.trim() || "A quiet moment"}</h2>
        {entry.tags.length > 0 && <div className="detail-tags">{entry.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div>}
        <div className="detail-body">{entry.body}</div>
        <div className="detail-actions">
          <Link className="button button-outline" to={`/app/journal/${encodeURIComponent(entry.id)}/edit`}><Pencil size={16} />Edit entry</Link>
          <button className="button button-danger" type="button" onClick={() => void handleDelete()} disabled={saving}><Trash2 size={16} />Delete</button>
        </div>
      </article>
    </section>
  );
}
