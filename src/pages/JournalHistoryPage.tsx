import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, EntryList, PageHeading } from "../components/Ui";
import { useJournal } from "../hooks/useJournal";
import { MOODS, sortEntries, type JournalEntry } from "../domain/journal";

const NO_ENTRIES: JournalEntry[] = [];

export function JournalHistoryPage() {
  const { data } = useJournal();
  const [query, setQuery] = useState("");
  const [mood, setMood] = useState("");
  const [tag, setTag] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const allEntries = data?.entries ?? NO_ENTRIES;

  const tags = useMemo(() => [...new Set(allEntries.flatMap((entry) => entry.tags))].sort((a, b) => a.localeCompare(b)), [allEntries]);
  const entries = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return sortEntries(allEntries).filter((entry) => {
      const searchable = `${entry.title} ${entry.body} ${entry.tags.join(" ")}`.toLocaleLowerCase();
      return (!normalizedQuery || searchable.includes(normalizedQuery))
        && (!mood || entry.mood === mood)
        && (!tag || entry.tags.some((entryTag) => entryTag.toLocaleLowerCase() === tag.toLocaleLowerCase()))
        && (!from || entry.date >= from)
        && (!to || entry.date <= to);
    });
  }, [allEntries, from, mood, query, tag, to]);

  const invalidDateRange = Boolean(from && to && from > to);
  if (!data) return null;

  const clearFilters = () => {
    setQuery("");
    setMood("");
    setTag("");
    setFrom("");
    setTo("");
  };

  return (
    <section>
      <PageHeading
        eyebrow="Your own words"
        title="My journal"
        description="Revisit a moment, search a thought, or see what you chose to capture along the way."
      >
        <Link className="button" to="/app/journal/new">＋ New entry</Link>
      </PageHeading>

      <div className="filter-grid surface" aria-label="Filter journal entries">
        <div className="field search-field"><label htmlFor="history-search">Search entries</label><input id="history-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search words or tags…" /></div>
        <div className="field"><label htmlFor="history-mood">Mood</label><select id="history-mood" value={mood} onChange={(event) => setMood(event.target.value)}><option value="">All moods</option>{MOODS.map((item) => <option value={item.id} key={item.id}>{item.emoji} {item.label}</option>)}</select></div>
        <div className="field"><label htmlFor="history-tag">Tag</label><select id="history-tag" value={tag} onChange={(event) => setTag(event.target.value)}><option value="">All tags</option>{tags.map((item) => <option value={item} key={item}>{item}</option>)}</select></div>
        <div className="field"><label htmlFor="history-from">From</label><input id="history-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></div>
        <div className="field"><label htmlFor="history-to">To</label><input id="history-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></div>
      </div>
      <div className="history-tools">
        <span aria-live="polite">{invalidDateRange ? "The start date must be before the end date." : `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`}</span>
        <button className="text-button" type="button" onClick={clearFilters}>Clear filters</button>
      </div>
      <section className="surface history-results" aria-label="Journal entries">
        {invalidDateRange
          ? <p className="filter-error" role="alert">Choose a start date before the end date to see results.</p>
          : entries.length
            ? <EntryList entries={entries} />
            : <div>
              <EmptyState
                title={data.entries.length ? "No entries match those filters" : "Your journal is still a blank page"}
                message={data.entries.length ? "Try another search or clear some filters." : "Your reflections will appear here when you write your first entry."}
                actionLabel={data.entries.length ? undefined : "Write an entry"}
                actionTo="/app/journal/new"
              />
              {data.entries.length > 0 && <div className="empty-actions"><button className="text-button" type="button" onClick={clearFilters}>Clear filters</button></div>}
            </div>}
      </section>
    </section>
  );
}
