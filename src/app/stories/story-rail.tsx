"use client";

import { useEffect, useRef, useState, useTransition, type ChangeEvent, type FormEvent } from "react";
import type { ActiveStory, StoryVisibility } from "../../domain/stories";
import { STORY_REACTIONS } from "../../domain/stories";
import { uploadMediaFile } from "../../lib/media/browser-uploader";
import { MEDIA_SIZE_LIMITS } from "../../lib/media/types";
import { cancelMediaUpload, deleteOwnedMedia, finalizeMediaUpload, prepareMediaUpload } from "../media/actions";
import { createStory, deleteStory, loadCloseFriends, loadStories, markStoryViewed, reactToStory, saveCloseFriends } from "./actions";
import { ReportControl } from "../reports/report-control";

const STORY_MIMES = ["image/jpeg", "image/png", "image/webp", "image/avif", "video/mp4", "video/webm"];
const VISIBILITY_OPTIONS: Array<{ value: StoryVisibility; label: string }> = [
  { value: "everyone", label: "Everyone" },
  { value: "followers", label: "Followers" },
  { value: "college", label: "My college" },
  { value: "close_friends", label: "Close Friends" },
];

export function StoryRail({ initialStories, signedIn }: { initialStories: ActiveStory[]; signedIn: boolean }) {
  const [stories, setStories] = useState(initialStories);
  const [active, setActive] = useState<ActiveStory | null>(null);
  const [caption, setCaption] = useState("");
  const [visibility, setVisibility] = useState<StoryVisibility>("followers");
  const [closeFriendNames, setCloseFriendNames] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStories((current) => current.filter((story) => Date.parse(story.expires_at) > Date.now()));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    void loadCloseFriends().then((result) => {
      if (result.usernames.length > 0) setCloseFriendNames(result.usernames.join(", "));
    });
  }, [signedIn]);

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0] ?? null;
    if (!selected) return;
    if (!STORY_MIMES.includes(selected.type) || selected.size < 1 || selected.size > MEDIA_SIZE_LIMITS.story) {
      setNotice("Choose a supported image or video up to 25 MB.");
      setFile(null);
      event.currentTarget.value = "";
      return;
    }
    setFile(selected);
    setNotice("");
  }

  function submitStory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    const selected = file;
    const selectedCaption = caption;
    const selectedVisibility = visibility;
    startTransition(async () => {
      let uploadedId: string | null = null;
      try {
        const prepared = await prepareMediaUpload({ mediaKind: "story", mimeType: selected.type, byteSize: selected.size });
        if (!prepared.intent) throw new Error(prepared.error ?? "We couldn't prepare the story.");
        const upload = await uploadMediaFile(prepared.intent, selected);
        if (!upload.ok) {
          await cancelMediaUpload(prepared.intent.mediaId);
          throw new Error(upload.message ?? "The upload failed.");
        }
        const finalized = await finalizeMediaUpload(prepared.intent.mediaId);
        if (!finalized.ok || !finalized.mediaId) {
          await cancelMediaUpload(prepared.intent.mediaId);
          throw new Error(finalized.error ?? "We couldn't verify the file.");
        }
        uploadedId = finalized.mediaId;
        const result = await createStory({ mediaId: uploadedId, caption: selectedCaption, visibility: selectedVisibility });
        if (!result.ok) {
          await deleteOwnedMedia(uploadedId);
          uploadedId = null;
          throw new Error(result.error ?? "We couldn't share the story.");
        }
        setFile(null);
        setCaption("");
        setNotice("Story shared. It will expire after 24 hours.");
        const updated = await loadStories();
        setStories(updated.stories);
      } catch (error) {
        if (uploadedId) await deleteOwnedMedia(uploadedId);
        setNotice(error instanceof Error ? error.message : "We couldn't share the story.");
      }
    });
  }

  function saveFriends(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await saveCloseFriends(closeFriendNames);
      setNotice(result.ok ? "Close Friends list updated." : result.error ?? "We couldn't save that list.");
    });
  }

  function openStory(story: ActiveStory) {
    setActive(story);
    if (signedIn && !story.is_mine) {
      void markStoryViewed(story.story_id);
      setStories((current) => current.map((item) => item.story_id === story.story_id ? { ...item, viewed_by_me: true } : item));
    }
  }

  function sendReaction(reaction: typeof STORY_REACTIONS[number]) {
    if (!active) return;
    startTransition(async () => {
      const result = await reactToStory(active.story_id, reaction);
      setNotice(result.ok ? "Reaction sent." : result.error ?? "We couldn't send that reaction.");
    });
  }

  function removeStory() {
    if (!active?.is_mine) return;
    startTransition(async () => {
      const result = await deleteStory(active.story_id);
      if (!result.ok) {
        setNotice(result.error ?? "We couldn't remove that story.");
        return;
      }
      setStories((current) => current.filter((story) => story.story_id !== active.story_id));
      setActive(null);
      setNotice("Story removed.");
    });
  }

  useEffect(() => {
    if (active) dialogRef.current?.focus();
  }, [active]);

  return (
    <section className="story-rail" aria-label="Campus stories">
      <div className="story-rail-heading"><div><span className="community-category">24 HOUR STORIES</span><h2>Campus moments</h2></div>
        {!signedIn && <a href="/auth?mode=login&returnTo=%2Ffeed">Sign in to share</a>}
      </div>
      <div className="story-strip">
        {signedIn && <button type="button" className="story-add" onClick={() => { const details = document.getElementById("story-create-details") as HTMLDetailsElement | null; if (details) details.open = true; }}>
          <span aria-hidden="true">＋</span><strong>Your story</strong>
        </button>}
        {stories.map((story) => <button type="button" className={`story-avatar${story.viewed_by_me ? " is-viewed" : ""}`} key={story.story_id} onClick={() => openStory(story)}>
          <span aria-hidden="true">{story.is_mine ? "＋" : story.author_label.slice(0, 1).toUpperCase()}</span>
          <strong>{story.is_mine ? "Your story" : story.author_label}</strong>
        </button>)}
        {stories.length === 0 && <p className="story-empty">The next campus moment could start here.</p>}
      </div>
      {signedIn && <details id="story-create-details" className="story-create-details">
        <summary>Share a story</summary>
        <form className="story-create-form" onSubmit={submitStory}>
          <label htmlFor="story-file">Photo or video (up to 25 MB)</label>
          <input id="story-file" type="file" accept={STORY_MIMES.join(",")} capture="environment" onChange={chooseFile} disabled={pending} />
          {file && <p className="story-file-name">{file.name}</p>}
          <label htmlFor="story-caption">Caption</label>
          <input id="story-caption" value={caption} maxLength={500} onChange={(event) => setCaption(event.target.value)} />
          <label htmlFor="story-visibility">Who can view it?</label>
          <select id="story-visibility" value={visibility} onChange={(event) => setVisibility(event.target.value as StoryVisibility)}>
            {VISIBILITY_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
          <button className="live-feed-more" type="submit" disabled={pending || !file}>{pending ? "Sharing…" : "Share for 24 hours"}</button>
        </form>
        <form className="story-friends-form" onSubmit={saveFriends}>
          <label htmlFor="close-friends">Close Friends usernames, separated by commas</label>
          <textarea id="close-friends" value={closeFriendNames} maxLength={1500} onChange={(event) => setCloseFriendNames(event.target.value)} rows={2} placeholder="e.g. aria, sam_24" />
          <button type="submit" disabled={pending}>Save Close Friends list</button>
        </form>
      </details>}
      {notice && <p className="story-notice" role="status">{notice}</p>}
      {active && <div className="story-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setActive(null); }}>
        <section className="story-dialog" role="dialog" aria-modal="true" aria-label={`Story by ${active.author_label}`} tabIndex={-1} ref={dialogRef} onKeyDown={(event) => { if (event.key === "Escape") setActive(null); }}>
          <header><div><strong>{active.author_label}</strong><time dateTime={active.created_at}>{new Date(active.created_at).toLocaleString()}</time></div>
            <button type="button" aria-label="Close story" onClick={() => setActive(null)}>×</button></header>
          {active.mime_type.startsWith("video/")
            ? <video className="story-media" src={active.signed_url} controls playsInline autoPlay />
            : <img className="story-media" src={active.signed_url} alt={`Story by ${active.author_label}`} />}
          {active.caption && <p className="story-caption">{active.caption}</p>}
          <footer>
            {active.is_mine ? <button type="button" onClick={removeStory} disabled={pending}>Delete story</button> : signedIn && <div className="story-reactions" aria-label="React to story">
              {STORY_REACTIONS.map((reaction) => <button type="button" key={reaction} onClick={() => sendReaction(reaction)} disabled={pending} aria-label={`React ${reaction}`}>{reaction}</button>)}
            </div>}
          </footer>
          {!active.is_mine && <ReportControl targetType="story" targetId={active.story_id} signedIn={signedIn} />}
        </section>
      </div>}
    </section>
  );
}
