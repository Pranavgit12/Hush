"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createCommunityPost } from "../feed/actions";
import { createCommunityPoll } from "../polls/actions";

export function CommunityComposer({ communityId }: { communityId: string }) {
  const [body, setBody] = useState("");
  const [notice, setNotice] = useState("");
  const [kind, setKind] = useState<"post" | "poll">("post");
  const [options, setOptions] = useState(["", ""]);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [closesAt, setClosesAt] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    startTransition(async () => {
      const result = kind === "poll"
        ? await createCommunityPoll({
          communityId, body, options, allowMultiple,
          closesAt: closesAt ? new Date(closesAt).toISOString() : null,
        })
        : await createCommunityPost({ communityId, body });
      setNotice(result.message);
      if (result.ok) {
        setBody("");
        setOptions(["", ""]);
        setAllowMultiple(false);
        setClosesAt("");
        router.refresh();
      }
    });
  }

  return (
    <form className="live-feed-composer" onSubmit={submit}>
      <div className="community-composer-tabs" aria-label="Choose post type">
        <button type="button" aria-pressed={kind === "post"} onClick={() => setKind("post")}>Discussion</button>
        <button type="button" aria-pressed={kind === "poll"} onClick={() => setKind("poll")}>Poll</button>
      </div>
      <label htmlFor="community-post-body">{kind === "poll" ? "Ask a question" : "Start a discussion"}</label>
      <textarea id="community-post-body" value={body} onChange={(event) => setBody(event.target.value)} maxLength={10000} required rows={3} placeholder={kind === "poll" ? "What should the community weigh in on?" : "Share a question, idea, or campus update…"} />
      {kind === "poll" && <div className="community-poll-fields">
        <fieldset><legend>Options (2–10)</legend>
          {options.map((option, index) => <div className="community-poll-option-field" key={index}>
            <label className="sr-only" htmlFor={`poll-option-${communityId}-${index}`}>Option {index + 1}</label>
            <input id={`poll-option-${communityId}-${index}`} value={option} maxLength={180} onChange={(event) => setOptions((current) => current.map((value, itemIndex) => itemIndex === index ? event.target.value : value))} placeholder={`Option ${index + 1}`} required />
            {options.length > 2 && <button type="button" onClick={() => setOptions((current) => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove option ${index + 1}`}>Remove</button>}
          </div>)}
          {options.length < 10 && <button type="button" onClick={() => setOptions((current) => [...current, ""])}>Add option</button>}
        </fieldset>
        <label className="community-poll-multiple"><input type="checkbox" checked={allowMultiple} onChange={(event) => setAllowMultiple(event.target.checked)} /> Allow multiple choices</label>
        <label htmlFor={`poll-closes-${communityId}`}>Optional closing time</label>
        <input id={`poll-closes-${communityId}`} type="datetime-local" value={closesAt} onChange={(event) => setClosesAt(event.target.value)} />
      </div>}
      <div className="live-feed-composer-footer"><span>Visible to members of this community</span><button className="live-feed-more" type="submit" disabled={pending || !body.trim() || (kind === "poll" && (options.some((option) => !option.trim()) || new Set(options.map((option) => option.trim().toLowerCase())).size !== options.length))}>{pending ? "Sharing…" : kind === "poll" ? "Create poll" : "Post"}</button></div>
      {notice && <p role="status">{notice}</p>}
    </form>
  );
}
