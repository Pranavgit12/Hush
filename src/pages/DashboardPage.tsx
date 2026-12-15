import { ArrowRight, Bookmark, Heart, MessageCircle, Search, Share2, ShieldCheck, Sparkles, TrendingUp, UsersRound } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { MoodSelector } from "../components/MoodSelector";
import { useJournal } from "../hooks/useJournal";
import { useDiscovery } from "../hooks/useDiscovery";
import { samplePosts, type FeedKind } from "../data/discovery";
import type { MoodId } from "../domain/journal";
import { getMood, todayISO } from "../domain/journal";

const filters: { value: FeedKind | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "question", label: "Questions" },
  { value: "poll", label: "Polls" },
];

export function DashboardPage() {
  const { data, saveCheckIn, saving } = useJournal();
  const { savedIds, toggleSaved } = useDiscovery();
  const [filter, setFilter] = useState<FeedKind | "all">("all");
  const [feedMode, setFeedMode] = useState<"for-you" | "following">("for-you");
  const [query, setQuery] = useState("");
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [openReplies, setOpenReplies] = useState<string[]>([]);
  const [repliesByPost, setRepliesByPost] = useState<Record<string, { alias: string; text: string }[]>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [selectedPoll, setSelectedPoll] = useState<Record<string, number>>({});
  const [shareFeedback, setShareFeedback] = useState("");

  const posts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return samplePosts.filter((post) => {
      const matchesFilter = filter === "all" || post.kind === filter;
      const matchesFollowing = feedMode === "for-you" || post.following;
      const searchable = `${post.title} ${post.body} ${post.topic} ${post.community}`.toLocaleLowerCase();
      return matchesFilter && matchesFollowing && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
  }, [feedMode, filter, query]);

  if (!data) return null;

  const selectedMood = data.checkIns[todayISO()];
  const toggleId = (ids: string[], id: string) => ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id];
  const submitReply = (event: FormEvent<HTMLFormElement>, postId: string) => {
    event.preventDefault();
    const text = drafts[postId]?.trim();
    if (!text) return;
    setRepliesByPost((current) => ({
      ...current,
      [postId]: [...(current[postId] ?? samplePosts.find((post) => post.id === postId)?.replies ?? []), { alias: data.profile.name.trim() || "You", text }],
    }));
    setDrafts((current) => ({ ...current, [postId]: "" }));
  };
  const sharePost = async (postId: string) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/app#post=${postId}`);
      setShareFeedback("Conversation link copied.");
    } catch {
      setShareFeedback("Clipboard access is unavailable in this browser.");
    }
  };

  return (
    <section className="campus-page home-page">
      <header className="campus-heading">
        <div>
          <span className="eyebrow">A quieter corner of SMRU Hyderabad</span>
          <h1 className="serif">Campus conversations</h1>
          <p>Small thoughts, honest questions, and a little more room to be yourself.</p>
        </div>
        <span className="campus-privacy"><ShieldCheck size={17} aria-hidden="true" /> Your identity stays yours</span>
      </header>

      <section className="home-discovery" aria-label="Discover on Hush">
        <article className="home-prompt glass-panel">
          <div className="home-prompt-top"><span className="prompt-mark"><Sparkles size={16} aria-hidden="true" /></span><span className="eyebrow">A small prompt for today</span></div>
          <h2>What is something you wish you had heard earlier this year?</h2>
          <Link className="prompt-link" to="/app/journal/new">Take a moment to write <ArrowRight size={15} aria-hidden="true" /></Link>
        </article>
        <aside className="home-room-moments glass-panel">
          <div className="home-room-heading"><div><span className="eyebrow">Around your campus</span><h2>Room moments</h2></div><Link aria-label="Explore all rooms" to="/app/room"><ArrowRight size={16} aria-hidden="true" /></Link></div>
          <Link className="room-moment-row" to="/app/room"><span className="room-moment-icon"><UsersRound size={15} aria-hidden="true" /></span><span><strong>Study, softly</strong><small>Making time for a real break</small></span><ArrowRight size={14} aria-hidden="true" /></Link>
          <Link className="room-moment-row" to="/app/room"><span className="room-moment-icon room-moment-icon-alt"><Sparkles size={15} aria-hidden="true" /></span><span><strong>Make room</strong><small>Sharing unfinished ideas</small></span><ArrowRight size={14} aria-hidden="true" /></Link>
        </aside>
      </section>

      <div className="campus-layout">
        <section className="campus-main" aria-label="Campus feed">
          <section className="surface feed-controls" aria-label="Campus feed controls">
            <div className="feed-tabs feed-audience" role="group" aria-label="Choose your feed">
              <button aria-pressed={feedMode === "for-you"} className={`feed-tab${feedMode === "for-you" ? " active" : ""}`} onClick={() => setFeedMode("for-you")} type="button">For You</button>
              <button aria-pressed={feedMode === "following"} className={`feed-tab${feedMode === "following" ? " active" : ""}`} onClick={() => setFeedMode("following")} type="button">Following</button>
            </div>
            <div className="feed-tabs" role="group" aria-label="Filter by conversation type">
              {filters.map((item) => (
                <button
                  aria-pressed={filter === item.value}
                  className={`feed-tab${filter === item.value ? " active" : ""}`}
                  key={item.value}
                  onClick={() => setFilter(item.value)}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <label className="feed-search">
              <Search size={17} aria-hidden="true" />
              <span className="visually-hidden">Search campus conversations</span>
              <input onChange={(event) => setQuery(event.target.value)} placeholder="Search conversations" type="search" value={query} />
              {query && <button aria-label="Clear search" onClick={() => setQuery("")} type="button">×</button>}
            </label>
          </section>

          {shareFeedback && <p className="feed-share-feedback" role="status">{shareFeedback}</p>}
          <div className="feed-list" aria-live="polite">
            {posts.length ? posts.map((post) => {
              const isLiked = likedIds.includes(post.id);
              const isSaved = savedIds.includes(post.id);
              const repliesVisible = openReplies.includes(post.id);
              const replies = repliesByPost[post.id] ?? post.replies;
              const votes = post.options?.reduce((total, option) => total + option.votes, 0) ?? 0;
              return (
                <article className="surface feed-post" key={post.id}>
                  <div className="feed-post-header">
                    <span className={`feed-avatar avatar-${post.initials.toLowerCase()}`} aria-hidden="true">{post.initials}</span>
                    <div className="feed-author">
                      <strong>{post.alias}</strong>
                      <span>{post.time} <i aria-hidden="true">·</i> {post.community}</span>
                    </div>
                    <span className={`feed-kind kind-${post.kind}`}>
                      {post.kind === "question" ? "Question" : post.kind === "poll" ? "Campus poll" : post.kind === "moment" ? "Room moment" : post.kind === "visual" ? "Visual note" : "Reflection"}
                    </span>
                  </div>
                  {post.roomMoment && <p className="feed-room-moment"><UsersRound size={13} aria-hidden="true" /> {post.roomMoment}</p>}
                  <div className="feed-topic">{post.topic}</div>
                  <h2>{post.title}</h2>
                  {post.body && <p className="feed-post-body">{post.body}</p>}
                  {post.media && <div aria-label={post.media.label} className={`feed-media scene-${post.media.scene}`} role="img"><span>{post.media.label}</span></div>}

                  {post.options && (
                    <div className="feed-poll" aria-label={`Poll: ${post.title}`}>
                      {post.options.map((option, index) => {
                        const percent = Math.round((option.votes / votes) * 100);
                        const selected = selectedPoll[post.id] === index;
                        return (
                          <button
                            aria-pressed={selected}
                            className={`feed-poll-option${selected ? " selected" : ""}`}
                            key={option.text}
                            onClick={() => setSelectedPoll((current) => ({ ...current, [post.id]: index }))}
                            type="button"
                          >
                            <span className="poll-result" style={{ width: `${percent}%` }} />
                            <span className="poll-option-label">{option.text}</span>
                            <span className="poll-percent">{percent}%</span>
                          </button>
                        );
                      })}
                      <div className="poll-caption">{votes} votes · Voter identities hidden</div>
                    </div>
                  )}

                  {post.tags.length > 0 && (
                    <div className="feed-tags">{post.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>
                  )}
                  <div className="feed-actions">
                    <button
                      aria-pressed={isLiked}
                      className={isLiked ? "selected" : ""}
                      aria-label={`${isLiked ? "Unlike" : "Like"} · ${post.likes + Number(isLiked)}`}
                      onClick={() => setLikedIds((current) => toggleId(current, post.id))}
                      type="button"
                    >
                      <Heart size={17} aria-hidden="true" /> {post.likes + Number(isLiked)}
                    </button>
                    <button
                      aria-expanded={repliesVisible}
                      aria-label={`${repliesVisible ? "Hide" : "Show"} comments · ${replies.length}`}
                      onClick={() => setOpenReplies((current) => toggleId(current, post.id))}
                      type="button"
                    >
                      <MessageCircle size={17} aria-hidden="true" /> {replies.length} replies
                    </button>
                    <button
                      aria-pressed={isSaved}
                      className={isSaved ? "selected" : ""}
                      aria-label={isSaved ? "Remove saved post" : "Save post"}
                      onClick={() => toggleSaved(post.id)}
                      type="button"
                    >
                      <Bookmark size={17} aria-hidden="true" /> {isSaved ? "Saved" : "Save"}
                    </button>
                    <button aria-label={`Share ${post.title}`} onClick={() => void sharePost(post.id)} type="button">
                      <Share2 size={16} aria-hidden="true" /><span>Share</span>
                    </button>
                  </div>
                  {repliesVisible && (
                    <section className="feed-replies" aria-label={`Comments on ${post.title}`}>
                      {replies.length
                        ? replies.map((reply, index) => <p key={`${reply.alias}-${index}`}><strong>{reply.alias}</strong>{reply.text}</p>)
                        : <p>No replies yet. Start a kind conversation.</p>}
                      <form className="reply-form" onSubmit={(event) => submitReply(event, post.id)}>
                        <label className="visually-hidden" htmlFor={`reply-${post.id}`}>Write a comment</label>
                        <input id={`reply-${post.id}`} maxLength={240} onChange={(event) => setDrafts((current) => ({ ...current, [post.id]: event.target.value }))} placeholder="Add a thoughtful reply…" value={drafts[post.id] ?? ""} />
                        <button className="text-button" disabled={!drafts[post.id]?.trim()} type="submit">Reply</button>
                      </form>
                    </section>
                  )}
                </article>
              );
            }) : (
              <div className="surface feed-empty">
                <h2>{feedMode === "following" ? "Your following feed is quiet" : "No conversations found"}</h2>
                <p>{feedMode === "following" ? "Followed voices will appear here as they share." : "Try another search or conversation type."}</p>
                <button className="text-button" onClick={() => { setQuery(""); setFilter("all"); setFeedMode("for-you"); }} type="button">Show all conversations</button>
              </div>
            )}
          </div>
        </section>

        <aside className="campus-sidebar">
          <section className="surface check-in-card" aria-labelledby="check-in-title">
            <div className="feed-section-title">
              <div><span className="eyebrow">Your wellbeing</span><h2 id="check-in-title">Quick check-in</h2></div>
              <span aria-hidden="true">☼</span>
            </div>
            <p>How are you feeling today?</p>
            <MoodSelector value={selectedMood} onChange={(value: MoodId) => void saveCheckIn(todayISO(), value)} />
            <p className="mood-status" aria-live="polite">
              {selectedMood
                ? `Checked in as ${getMood(selectedMood)?.label.toLowerCase()} today. Your check-in is private.`
                : "Just for you. Your mood is never posted."}
            </p>
            {saving && <span className="subtle-status" role="status">Saving your check-in…</span>}
          </section>

          <section className="surface trending-card">
            <div className="feed-section-title"><h2>Trending on campus</h2><TrendingUp size={18} aria-hidden="true" /></div>
            <button className="trending-item" onClick={() => { setFilter("all"); setQuery("final year"); }} type="button"><span>01</span><span><strong>#finalyear</strong><small>Honest conversations</small></span></button>
            <button className="trending-item" onClick={() => { setFilter("all"); setQuery("placement"); }} type="button"><span>02</span><span><strong>#placements</strong><small>Advice from students</small></span></button>
            <button className="trending-item" onClick={() => { setFilter("all"); setQuery("campus"); }} type="button"><span>03</span><span><strong>#campuslife</strong><small>What’s happening today</small></span></button>
          </section>

          <Link className="surface room-shortcut" to="/app/room">
            <span className="room-shortcut-icon"><UsersRound size={17} aria-hidden="true" /></span>
            <span><strong>Find your people</strong><small>Explore quieter campus rooms</small></span>
          </Link>

          <section className="surface privacy-card">
            <ShieldCheck size={19} aria-hidden="true" />
            <h2>A reminder about privacy</h2>
            <p>These are sample conversations for this local preview. Avoid sharing names or details that could identify you or someone else.</p>
          </section>

          <Link className="journal-shortcut" to="/app/journal">
            <span>Need a quieter space?</span>
            <strong>Open your private journal <span aria-hidden="true">→</span></strong>
          </Link>
        </aside>
      </div>
    </section>
  );
}
