import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, PenLine } from "lucide-react";
import type { ReactNode } from "react";
import { useJournal } from "../hooks/useJournal";
import { formatDate, getMood, type JournalEntry } from "../domain/journal";

export function PageHeading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1 className="serif">{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  );
}

export function EmptyState({
  title,
  message,
  actionLabel,
  actionTo,
  icon = "pen",
}: {
  title: string;
  message: string;
  actionLabel?: string;
  actionTo?: string;
  icon?: "pen" | "book";
}) {
  const Icon = icon === "book" ? BookOpen : PenLine;
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true"><Icon size={22} /></span>
      <h2>{title}</h2>
      <p>{message}</p>
      {actionLabel && actionTo && (
        <Link className="button" to={actionTo}>
          {actionLabel}<ArrowRight size={17} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

export function EntryCard({ entry }: { entry: JournalEntry }) {
  const mood = getMood(entry.mood);
  const title = entry.title.trim() || "A quiet moment";
  const preview = entry.body.length > 150 ? `${entry.body.slice(0, 150)}…` : entry.body;

  return (
    <article className="entry-card">
      <div className="entry-mood" role="img" aria-label={mood ? `Mood: ${mood.label}` : "No mood recorded"}>
        {mood ? mood.emoji : <PenLine size={17} aria-hidden="true" />}
      </div>
      <div className="entry-main">
        <Link className="entry-title" to={`/app/journal/${encodeURIComponent(entry.id)}`}>{title}</Link>
        <p className="entry-preview">{preview}</p>
        <div className="entry-meta">
          <time dateTime={entry.date}>{formatDate(entry.date)}</time>
          {mood && <span>· {mood.label}</span>}
          {entry.tags.slice(0, 3).map((tag) => <span className="tag" key={tag}>{tag}</span>)}
        </div>
      </div>
    </article>
  );
}

export function EntryList({
  entries,
  emptyTitle = "Your journal is still a blank page",
  emptyMessage = "Your reflections will appear here when you write your first entry.",
  actionLabel = "Write an entry",
  actionTo = "/app/journal/new",
}: {
  entries: JournalEntry[];
  emptyTitle?: string;
  emptyMessage?: string;
  actionLabel?: string;
  actionTo?: string;
}) {
  if (!entries.length) {
    return <EmptyState title={emptyTitle} message={emptyMessage} actionLabel={actionLabel} actionTo={actionTo} />;
  }
  return <div className="entry-list">{entries.map((entry) => <EntryCard entry={entry} key={entry.id} />)}</div>;
}

export function LoadingState({ label = "Opening your journal…" }: { label?: string }) {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <span className="loading-spinner" aria-hidden="true" />
      {label}
    </div>
  );
}

export function DemoDisclosure({ compact = false }: { compact?: boolean }) {
  return (
    <aside className={`demo-disclosure${compact ? " compact" : ""}`}>
      <strong>Local demo</strong>
      <p>Your entries are stored in this browser only. This demo has no account service or secure private storage; people with access to this browser profile may be able to read them.</p>
    </aside>
  );
}

export function JournalStatus() {
  const { error, notice, clearNotice, reload } = useJournal();
  if (!error && !notice) return null;
  return (
    <div className={`status-banner${error ? " error" : ""}`} role={error ? "alert" : "status"}>
      <p>{error ?? notice}</p>
      {error && <button className="text-button" type="button" onClick={() => void reload()}>Retry</button>}
      <button className="text-button" type="button" aria-label="Dismiss message" onClick={clearNotice}>Dismiss</button>
    </div>
  );
}
