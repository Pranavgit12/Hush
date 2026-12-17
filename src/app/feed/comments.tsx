"use client";

import { useState, useTransition, type FormEvent } from "react";
import { createPostComment, loadPostComments, type PublicComment } from "./actions";
import { ReportControl } from "../reports/report-control";

export function PostComments({ postId, signedIn, onCommentAdded }: { postId: string; signedIn: boolean; onCommentAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<PublicComment[]>([]);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<PublicComment | null>(null);
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();

  function refresh() {
    startTransition(async () => {
      const result = await loadPostComments(postId);
      setComments(result.comments);
      setNotice(result.error ?? "");
    });
  }

  function showComments() {
    setOpen((current) => !current);
    if (!open && signedIn) refresh();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    startTransition(async () => {
      const result = await createPostComment({ postId, parentId: replyTo?.id ?? null, body: draft });
      if (!result.ok) {
        setNotice(result.message ?? "We couldn't send that reply.");
        return;
      }
      onCommentAdded();
      setDraft("");
      setReplyTo(null);
      const updated = await loadPostComments(postId);
      setComments(updated.comments);
      setNotice(updated.error ?? "");
    });
  }

  return (
    <div className="live-feed-comments">
      <button className="live-feed-comment-toggle" type="button" aria-expanded={open} onClick={showComments}>
        {open ? "Hide replies" : "View replies"}
      </button>
      {open && (
        <div className="live-feed-comment-panel">
          {!signedIn ? (
            <p><a href="/auth?mode=login&returnTo=%2Ffeed">Sign in</a> to read and join this discussion.</p>
          ) : (
            <>
              {notice && <p className="live-feed-comment-notice" role="status">{notice}</p>}
              {pending && comments.length === 0 && <p className="live-feed-comment-muted">Loading replies…</p>}
              {!pending && comments.length === 0 && !notice && <p className="live-feed-comment-muted">No replies yet. Start the discussion.</p>}
              <ol className="live-feed-comment-list">
                {comments.map((comment) => (
                  <li className={comment.parent_id ? "live-feed-comment is-nested" : "live-feed-comment"} key={comment.id}>
                    <div className="live-feed-comment-meta"><strong>{comment.author_label}</strong><time dateTime={comment.created_at}>{new Date(comment.created_at).toLocaleString()}</time></div>
                    <p>{comment.body}</p>
                    <ReportControl targetType="comment" targetId={comment.id} signedIn={signedIn} />
                    <button type="button" className="live-feed-comment-reply" onClick={() => setReplyTo(comment)}>Reply</button>
                  </li>
                ))}
              </ol>
              <form className="live-feed-reply-form" onSubmit={submit}>
                {replyTo && <p>Replying to {replyTo.author_label} <button type="button" onClick={() => setReplyTo(null)}>Cancel</button></p>}
                <label className="sr-only" htmlFor={`reply-${postId}`}>Write a reply</label>
                <textarea id={`reply-${postId}`} value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={5000} required rows={2} placeholder="Join the discussion…" />
                <button className="live-feed-more" type="submit" disabled={pending || !draft.trim()}>{pending ? "Sending…" : replyTo ? "Reply" : "Comment"}</button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
