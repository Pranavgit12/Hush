import {
  ArrowLeft, ArrowUpRight, Bookmark, Check, ChevronLeft, ChevronRight, Clapperboard,
  Compass, Heart, MessageCircle, Pause, Play, Search, Send, Share2, ShieldCheck,
  Sparkles, Volume2, VolumeX, UsersRound, X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { samplePeople, samplePosts, sampleReels, sampleRooms, type DiscoveryRoom } from "../data/discovery";
import { useDiscovery } from "../hooks/useDiscovery";
import { useJournal } from "../hooks/useJournal";

const roomCategories = ["All", "Study", "Careers", "Campus life", "Creative"] as const;
type SearchCategory = "all" | "people" | "rooms" | "posts";

export function RoomsPage() {
  const { joinedRoomIds, toggleRoom } = useDiscovery();
  const [category, setCategory] = useState<(typeof roomCategories)[number]>("All");
  const [query, setQuery] = useState("");
  const [selectedRoom, setSelectedRoom] = useState<DiscoveryRoom | null>(null);

  const rooms = useMemo(() => sampleRooms.filter((room) => {
    const matchesCategory = category === "All" || room.category === category;
    const searchText = `${room.name} ${room.topic} ${room.description} ${room.category}`.toLocaleLowerCase();
    return matchesCategory && searchText.includes(query.trim().toLocaleLowerCase());
  }), [category, query]);

  return (
    <section className="discovery-page rooms-page">
      <PageIntro eyebrow="Find your corner" title="Room" description="Small communities for shared interests, questions and the everyday in-between." />
      {selectedRoom ? (
        <RoomDetail room={selectedRoom} joined={joinedRoomIds.includes(selectedRoom.id)} onBack={() => setSelectedRoom(null)} onToggle={() => toggleRoom(selectedRoom.id)} />
      ) : (
        <>
          <div className="glass-panel discovery-toolbar">
            <label className="discovery-search">
              <Search size={18} aria-hidden="true" />
              <span className="visually-hidden">Search rooms</span>
              <input onChange={(event) => setQuery(event.target.value)} placeholder="Search rooms or topics" type="search" value={query} />
              {query && <button aria-label="Clear room search" onClick={() => setQuery("")} type="button"><X size={15} /></button>}
            </label>
            <div className="filter-row" role="group" aria-label="Filter rooms by topic">
              {roomCategories.map((item) => (
                <button aria-pressed={category === item} className={`filter-chip${category === item ? " selected" : ""}`} key={item} onClick={() => setCategory(item)} type="button">{item}</button>
              ))}
            </div>
          </div>
          {rooms.length ? (
            <div className="room-grid">
              {rooms.map((room) => {
                const joined = joinedRoomIds.includes(room.id);
                return (
                  <article className="glass-card room-card" key={room.id}>
                    <div className={`room-mark room-mark-${room.id}`} aria-hidden="true">{room.initials}</div>
                    <span className="room-category">{room.category}</span>
                    <h2>{room.name}</h2>
                    <p className="room-topic">{room.topic}</p>
                    <p className="room-description">{room.description}</p>
                    <div className="room-meta"><span>{room.members + Number(joined)} members</span><span>{room.activity}</span></div>
                    <div className="room-actions">
                      <button className={`primary-action${joined ? " joined-action" : ""}`} onClick={() => toggleRoom(room.id)} type="button">
                        {joined ? <><Check size={16} aria-hidden="true" /> Joined</> : <><UsersRound size={16} aria-hidden="true" /> Join room</>}
                      </button>
                      <button className="icon-action" aria-label={`View ${room.name} details`} onClick={() => setSelectedRoom(room)} type="button"><ChevronRight size={18} aria-hidden="true" /></button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyDiscovery title="No rooms found" text="Try another topic or a shorter search." onClear={() => { setCategory("All"); setQuery(""); }} />
          )}
          <p className="sample-note"><ShieldCheck size={14} aria-hidden="true" /> Sample rooms only. No live chat or audio is connected.</p>
        </>
      )}
    </section>
  );
}

function RoomDetail({ room, joined, onBack, onToggle }: {
  room: DiscoveryRoom;
  joined: boolean;
  onBack: () => void;
  onToggle: () => void;
}) {
  return (
    <section className="glass-card room-detail">
      <button className="back-link" onClick={onBack} type="button"><ArrowLeft size={16} aria-hidden="true" /> All rooms</button>
      <div className={`room-mark room-mark-${room.id}`} aria-hidden="true">{room.initials}</div>
      <span className="room-category">{room.category}</span>
      <h2>{room.name}</h2>
      <p className="room-topic">{room.topic}</p>
      <p className="room-description">{room.description}</p>
      <div className="room-detail-facts"><span>{room.members + Number(joined)} members</span><span>{room.activity}</span><span>Community preview</span></div>
      <div className="detail-disclosure"><ShieldCheck size={17} aria-hidden="true" /><p>Conversations shown here are sample content. Joining updates your local demo state; it does not connect to a live community.</p></div>
      <button className={`primary-action room-detail-action${joined ? " joined-action" : ""}`} onClick={onToggle} type="button">
        {joined ? <><Check size={16} aria-hidden="true" /> Joined · Leave room</> : <><UsersRound size={16} aria-hidden="true" /> Join room</>}
      </button>
    </section>
  );
}

export function SearchPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<SearchCategory>("all");
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const normalizedQuery = query.trim().toLocaleLowerCase();

  const people = useMemo(() => samplePeople.filter((person) =>
    `${person.name} ${person.handle} ${person.note} ${person.topic}`.toLocaleLowerCase().includes(normalizedQuery)), [normalizedQuery]);
  const rooms = useMemo(() => sampleRooms.filter((room) =>
    `${room.name} ${room.topic} ${room.description} ${room.category}`.toLocaleLowerCase().includes(normalizedQuery)), [normalizedQuery]);
  const posts = useMemo(() => samplePosts.filter((post) =>
    `${post.title} ${post.body} ${post.topic} ${post.community}`.toLocaleLowerCase().includes(normalizedQuery)), [normalizedQuery]);
  const hasResults = (category === "all" && (people.length + rooms.length + posts.length > 0))
    || (category === "people" && people.length > 0)
    || (category === "rooms" && rooms.length > 0)
    || (category === "posts" && posts.length > 0);

  return (
    <section className="discovery-page search-page">
      <PageIntro eyebrow="Make a little connection" title="Search" description="Find a topic, a room, or a voice that feels familiar." />
      <label className="glass-panel search-main-field">
        <Search size={21} aria-hidden="true" />
        <span className="visually-hidden">Search people, rooms and conversations</span>
        <input autoComplete="off" onChange={(event) => setQuery(event.target.value)} placeholder="Try “study”, “campus” or “internship”" type="search" value={query} />
        {query && <button aria-label="Clear search" onClick={() => { setQuery(""); setSelectedPersonId(null); }} type="button"><X size={17} /></button>}
      </label>

      {!normalizedQuery ? (
        <div className="search-discovery">
          <section className="glass-card topic-discovery">
            <span className="section-kicker"><Compass size={15} aria-hidden="true" /> A place to start</span>
            <h2>What’s on your mind?</h2>
            <p>Explore a few conversations happening around campus.</p>
            <div className="topic-links">
              {["Campus life", "Study routines", "Internships", "Creative work"].map((topic) => (
                <button className="filter-chip" key={topic} onClick={() => setQuery(topic)} type="button">{topic}<ArrowUpRight size={14} aria-hidden="true" /></button>
              ))}
            </div>
          </section>
          <section className="search-suggestions">
            <div className="section-heading-inline"><div><span className="eyebrow">Good places to begin</span><h2>People & rooms</h2></div><Sparkles size={17} aria-hidden="true" /></div>
            <div className="suggestion-grid">
              {samplePeople.slice(0, 2).map((person) => <PersonRow key={person.id} person={person} selected={selectedPersonId === person.id} onSelect={() => setSelectedPersonId(selectedPersonId === person.id ? null : person.id)} />)}
              {sampleRooms.slice(0, 2).map((room) => <RoomRow key={room.id} room={room} />)}
            </div>
          </section>
          {selectedPersonId && <PersonPreview person={samplePeople.find((person) => person.id === selectedPersonId)!} onClose={() => setSelectedPersonId(null)} />}
        </div>
      ) : (
        <>
          <div className="search-categories" role="group" aria-label="Search result category">
            {([
              ["all", "All", people.length + rooms.length + posts.length],
              ["people", "People", people.length],
              ["rooms", "Rooms", rooms.length],
              ["posts", "Posts", posts.length],
            ] as const).map(([id, label, count]) => (
              <button aria-pressed={category === id} className={`filter-chip${category === id ? " selected" : ""}`} key={id} onClick={() => setCategory(id)} type="button">{label}<span>{count}</span></button>
            ))}
          </div>
          {hasResults ? (
            <div className="search-results">
              {(category === "all" || category === "people") && people.length > 0 && (
                <ResultSection title="People">
                  {people.map((person) => <PersonRow key={person.id} person={person} selected={selectedPersonId === person.id} onSelect={() => setSelectedPersonId(selectedPersonId === person.id ? null : person.id)} />)}
                </ResultSection>
              )}
              {(category === "all" || category === "rooms") && rooms.length > 0 && (
                <ResultSection title="Rooms">{rooms.map((room) => <RoomRow key={room.id} room={room} />)}</ResultSection>
              )}
              {(category === "all" || category === "posts") && posts.length > 0 && (
                <ResultSection title="Conversations">
                  {posts.map((post) => <article className="result-row result-post" key={post.id}><span className="result-avatar">{post.initials}</span><span className="result-copy"><strong>{post.title}</strong><small>{post.alias} · {post.topic}</small></span><MessageCircle size={16} aria-hidden="true" /></article>)}
                </ResultSection>
              )}
              {selectedPersonId && <PersonPreview person={people.find((person) => person.id === selectedPersonId) ?? samplePeople.find((person) => person.id === selectedPersonId)!} onClose={() => setSelectedPersonId(null)} />}
            </div>
          ) : (
            <EmptyDiscovery title="Nothing here yet" text={`We couldn't find anything for “${query.trim()}”. Try a broader topic or check the spelling.`} onClear={() => { setQuery(""); setCategory("all"); setSelectedPersonId(null); }} />
          )}
        </>
      )}
      <p className="sample-note"><ShieldCheck size={14} aria-hidden="true" /> Search results use local sample profiles, rooms and posts.</p>
    </section>
  );
}

function PersonRow({ person, selected, onSelect }: {
  person: (typeof samplePeople)[number];
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button aria-expanded={selected} className="result-row person-row" onClick={onSelect} type="button">
      <span className={`result-avatar avatar-${person.initials.toLowerCase()}`}>{person.initials}</span>
      <span className="result-copy"><strong>{person.name}</strong><small>{person.handle} · {person.topic}</small></span>
      <ChevronRight className={selected ? "rotated" : ""} size={17} aria-hidden="true" />
    </button>
  );
}

function PersonPreview({ person, onClose }: { person: (typeof samplePeople)[number]; onClose: () => void }) {
  return (
    <section className="glass-card person-preview">
      <button aria-label="Close profile preview" className="icon-action preview-close" onClick={onClose} type="button"><X size={17} /></button>
      <span className={`result-avatar preview-avatar avatar-${person.initials.toLowerCase()}`}>{person.initials}</span>
      <span className="eyebrow">Sample profile · {person.topic}</span>
      <h2>{person.name}</h2>
      <span className="muted">{person.handle}</span>
      <p>{person.note}</p>
      <span className="preview-disclaimer">A fictional profile for this local preview.</span>
    </section>
  );
}

function RoomRow({ room }: { room: DiscoveryRoom }) {
  return (
    <Link className="result-row room-result" to="/app/room">
      <span className={`room-mini room-mark-${room.id}`} aria-hidden="true"><UsersRound size={17} /></span>
      <span className="result-copy"><strong>{room.name}</strong><small>{room.category} · {room.members} members</small></span>
      <ChevronRight size={17} aria-hidden="true" />
    </Link>
  );
}

function ResultSection({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="glass-card result-section"><h2>{title}</h2><div>{children}</div></section>;
}

export function ReelsPage() {
  const { savedIds, toggleSaved } = useDiscovery();
  const [reelIndex, setReelIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentsByReel, setCommentsByReel] = useState<Record<string, { alias: string; text: string }[]>>({});
  const progressRef = useRef(0);
  const touchStartX = useRef<number | null>(null);
  const reel = sampleReels[reelIndex];
  const isSaved = savedIds.includes(reel.id);
  const liked = likedIds.includes(reel.id);
  const comments = commentsByReel[reel.id] ?? reel.comments;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const next = progressRef.current + 1;
      progressRef.current = Math.min(next, reel.durationSeconds);
      setProgress(progressRef.current);
      if (next >= reel.durationSeconds) setPlaying(false);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [playing, reel.durationSeconds, reel.id]);

  function showReel(index: number) {
    const next = (index + sampleReels.length) % sampleReels.length;
    progressRef.current = 0;
    setProgress(0);
    setPlaying(false);
    setReelIndex(next);
    setFeedback("");
    setCommentsOpen(false);
  }

  function updateProgress(value: number) {
    progressRef.current = value;
    setProgress(value);
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    const start = touchStartX.current;
    touchStartX.current = null;
    if (start === null) return;
    const difference = event.changedTouches[0].clientX - start;
    if (Math.abs(difference) < 60) return;
    showReel(reelIndex + (difference < 0 ? 1 : -1));
  }

  function addComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = commentDraft.trim();
    if (!text) return;
    setCommentsByReel((current) => ({
      ...current,
      [reel.id]: [...(current[reel.id] ?? reel.comments), { alias: "You", text }],
    }));
    setCommentDraft("");
  }

  async function shareReel() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/app/reels#${reel.id}`);
      setFeedback("Preview link copied.");
    } catch {
      setFeedback("Clipboard access is unavailable in this browser.");
    }
  }

  return (
    <section className="discovery-page reels-page">
      <PageIntro eyebrow="A moment, in motion" title="Reels" description="Short campus moments, shared at your own pace. Previews never autoplay with sound." />
      <div className="reel-discovery-row">
        <span className="eyebrow">Explore a feeling</span>
        <div className="reel-topic-picks" role="group" aria-label="Choose a reel topic">
          {sampleReels.map((item, index) => (
            <button aria-pressed={reelIndex === index} className={reelIndex === index ? "selected" : ""} key={item.id} onClick={() => showReel(index)} type="button">{item.topic}</button>
          ))}
        </div>
      </div>
      <article className="reel-layout">
        <div
          aria-label={`Illustrated local reel preview: ${reel.topic}`}
          className={`reel-visual scene-${reel.scene}${playing ? " is-playing" : ""}`}
          onTouchEnd={handleTouchEnd}
          onTouchStart={(event) => { touchStartX.current = event.touches[0].clientX; }}
          role="group"
        >
          <div className="reel-sky" />
          <div className="reel-sun" />
          <div className="reel-horizon" />
          <div className="reel-building building-one" />
          <div className="reel-building building-two" />
          <div className="reel-tree tree-one" />
          <div className="reel-tree tree-two" />
          <div className="reel-light" />
          <div className="reel-overline"><span className="reel-live-dot" /> LOCAL PREVIEW</div>
          <button aria-label={playing ? "Pause preview animation" : progress >= reel.durationSeconds ? "Replay preview animation" : "Play preview animation"} className="reel-play" onClick={() => { if (progress >= reel.durationSeconds) updateProgress(0); setPlaying((current) => !current); }} type="button">
            {playing ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" />}
          </button>
          <div className="reel-caption">
            <span className="reel-topic">{reel.topic}</span>
            <p>{reel.caption}</p>
            <span className="reel-creator"><span>{reel.initials}</span>{reel.creator} <span className="reel-separator">·</span> Sample creator</span>
          </div>
          <span className="reel-duration">{reel.duration}</span>
          <label className="visually-hidden" htmlFor="reel-progress">Preview position</label>
          <input aria-valuetext={`${progress} seconds of ${reel.durationSeconds} seconds`} className="reel-progress" id="reel-progress" max={reel.durationSeconds} min="0" onChange={(event) => updateProgress(Number(event.target.value))} type="range" value={progress} />
        </div>
        <aside className="glass-card reel-side">
          <div className="reel-side-heading"><span className="section-kicker"><Clapperboard size={15} aria-hidden="true" /> Reel {reelIndex + 1} of {sampleReels.length}</span><span className="reel-context">{reel.topic}</span></div>
          <h2>{reelIndex === 0 ? "Between classes, between plans." : reelIndex === 1 ? "A softer kind of study break." : "Make something just because."}</h2>
          <p>This illustrated reel is a local visual preview. There is no video or audio file connected.</p>
          <div className="reel-navigation-controls">
            <button className="glass-control" onClick={() => showReel(reelIndex - 1)} type="button"><ChevronLeft size={16} aria-hidden="true" /> Previous</button>
            <button className="glass-control" onClick={() => showReel(reelIndex + 1)} type="button">Next <ChevronRight size={16} aria-hidden="true" /></button>
          </div>
          <div className="reel-control-row">
            <button aria-label={muted ? "Unmute preview" : "Mute preview"} aria-pressed={muted} className="reel-control" onClick={() => setMuted((current) => !current)} type="button">
              {muted ? <VolumeX size={17} aria-hidden="true" /> : <Volume2 size={17} aria-hidden="true" />}<span>{muted ? "Muted" : "Unmuted"}</span>
            </button>
            <button aria-label={liked ? "Unlike reel" : "Like reel"} aria-pressed={liked} className={`reel-control${liked ? " selected" : ""}`} onClick={() => setLikedIds((current) => current.includes(reel.id) ? current.filter((id) => id !== reel.id) : [...current, reel.id])} type="button">
              <Heart size={17} fill={liked ? "currentColor" : "none"} /><span>{liked ? "Liked" : "Like"}</span>
            </button>
            <button aria-pressed={isSaved} className={`reel-control${isSaved ? " selected" : ""}`} onClick={() => toggleSaved(reel.id)} type="button">
              <Bookmark size={17} fill={isSaved ? "currentColor" : "none"} /><span>{isSaved ? "Saved" : "Save"}</span>
            </button>
            <button aria-expanded={commentsOpen} className="reel-control" onClick={() => setCommentsOpen((open) => !open)} type="button"><MessageCircle size={17} aria-hidden="true" /><span>Comments · {comments.length}</span></button>
            <button className="reel-control" onClick={() => void shareReel()} type="button"><Share2 size={17} aria-hidden="true" /><span>Share</span></button>
          </div>
          {commentsOpen && (
            <section className="reel-comments" aria-label={`Comments on ${reel.topic}`}>
              {comments.map((comment, index) => <p key={`${comment.alias}-${index}`}><strong>{comment.alias}</strong>{comment.text}</p>)}
              <form className="reel-comment-form" onSubmit={addComment}>
                <label className="visually-hidden" htmlFor="reel-comment">Add a reel comment</label>
                <input id="reel-comment" maxLength={240} onChange={(event) => setCommentDraft(event.target.value)} placeholder="Add a kind thought…" value={commentDraft} />
                <button aria-label="Send comment" disabled={!commentDraft.trim()} type="submit"><Send size={15} aria-hidden="true" /></button>
              </form>
            </section>
          )}
          <p className="reel-feedback" aria-live="polite">{feedback}</p>
          <p className="reel-footnote"><ShieldCheck size={15} aria-hidden="true" /> Fictional creator · local preview · swipe to explore</p>
        </aside>
      </article>
    </section>
  );
}

export function ProfilePage() {
  const { data, saveProfile, saving } = useJournal();
  const { savedIds } = useDiscovery();
  const [section, setSection] = useState<"posts" | "saved">("posts");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(data?.profile.name ?? "");
  const savedPosts = samplePosts.filter((post) => savedIds.includes(post.id));
  const savedReels = sampleReels.filter((reel) => savedIds.includes(reel.id));

  if (!data) return null;
  const profile = data.profile;

  async function updateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await saveProfile({ ...profile, name: name.trim() });
    if (saved) setEditing(false);
  }

  const displayName = data.profile.name.trim() || "Quiet member";
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return (
    <section className="discovery-page profile-page">
      <PageIntro eyebrow="Your space" title="Profile" description="A small introduction, shaped at your own pace." />
      <section className="glass-card profile-card">
        <div className="profile-identity">
          <span className="profile-avatar">{initials || "Q"}</span>
          <div className="profile-copy"><span className="eyebrow">Local demo profile</span><h2>{displayName}</h2><p>@quiet.member · anonymous by default</p></div>
          <button className="glass-control edit-profile" onClick={() => { setName(data.profile.name); setEditing((current) => !current); }} type="button">{editing ? "Cancel" : "Edit profile"}</button>
        </div>
        <p className="profile-bio">Here to listen, learn and share a little more honestly.</p>
        <div className="profile-facts"><span><strong>{data.entries.length}</strong> journal {data.entries.length === 1 ? "entry" : "entries"}</span><span><strong>{savedIds.length}</strong> saved {savedIds.length === 1 ? "item" : "items"}</span></div>
        {editing && (
          <form className="profile-edit-form" onSubmit={(event) => void updateProfile(event)}>
            <label htmlFor="profile-display-name">Display name</label>
            <input id="profile-display-name" autoComplete="nickname" maxLength={60} onChange={(event) => setName(event.target.value)} placeholder="Choose a name or leave blank" value={name} />
            <div className="profile-edit-actions">
              <span>Your name is stored in this browser only.</span>
              <button className="primary-action" disabled={saving} type="submit">{saving ? "Saving…" : "Save profile"}</button>
            </div>
          </form>
        )}
      </section>

      <div className="profile-content-heading">
        <div className="profile-tabs" role="group" aria-label="Profile content">
          <button aria-pressed={section === "posts"} className={section === "posts" ? "selected" : ""} onClick={() => setSection("posts")} type="button">Posts</button>
          <button aria-pressed={section === "saved"} className={section === "saved" ? "selected" : ""} onClick={() => setSection("saved")} type="button">Saved <span>{savedIds.length}</span></button>
        </div>
        <Link className="profile-settings-link" to="/app/settings">Journal & settings <ArrowUpRight size={15} aria-hidden="true" /></Link>
      </div>

      {section === "posts" ? (
        <section className="glass-card profile-empty">
          <span className="empty-orbit" aria-hidden="true"><MessageCircle size={19} /></span>
          <h2>Your posts will live here</h2>
          <p>You haven’t shared a conversation yet. When you do, you can find it here.</p>
          <Link className="text-link" to="/app">Explore the home feed <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </section>
      ) : (
        <section className="glass-card saved-section">
          <h2>Saved for later</h2>
          {savedPosts.length > 0 || savedReels.length > 0 ? (
            <div className="saved-list">
              {savedPosts.map((post) => <article className="saved-item" key={post.id}><span className="result-avatar">{post.initials}</span><span><strong>{post.title}</strong><small>{post.alias} · {post.topic}</small></span><Bookmark size={16} aria-hidden="true" /></article>)}
              {savedReels.map((reel) => <article className="saved-item" key={reel.id}><span className="reel-mini"><Play size={15} fill="currentColor" /></span><span><strong>{reel.topic}</strong><small>{reel.creator} · Reel preview</small></span><Bookmark size={16} aria-hidden="true" /></article>)}
            </div>
          ) : (
            <div className="profile-empty saved-empty"><span className="empty-orbit" aria-hidden="true"><Bookmark size={18} /></span><h2>Nothing saved just yet</h2><p>Save a conversation or reel and it’ll be waiting here.</p><Link className="text-link" to="/app">Back to Home <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
          )}
        </section>
      )}
      <p className="sample-note"><ShieldCheck size={14} aria-hidden="true" /> Profile details and journal entries stay in this browser demo; this is not a secure account.</p>
    </section>
  );
}

function PageIntro({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <header className="discovery-heading"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></header>;
}

function EmptyDiscovery({ title, text, onClear }: { title: string; text: string; onClear: () => void }) {
  return (
    <section className="glass-card discovery-empty">
      <span className="empty-orbit" aria-hidden="true"><Search size={19} /></span>
      <h2>{title}</h2><p>{text}</p>
      <button className="text-link" onClick={onClear} type="button">Clear filters <X size={14} aria-hidden="true" /></button>
    </section>
  );
}
