"use client";

import { useState, useTransition } from "react";
import type { PublicPoll } from "../../domain/polls";
import { castPollVote } from "../polls/actions";

export function PollCard({ postId, initialPoll, signedIn }: { postId: string; initialPoll: PublicPoll | null | undefined; signedIn: boolean }) {
  const [poll, setPoll] = useState(initialPoll ?? null);
  const [selected, setSelected] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();
  const hasVoted = Boolean(poll?.options.some((option) => option.votedByMe));
  const canVote = signedIn && poll && !poll.closed && !hasVoted;

  function toggleOption(optionId: string) {
    if (!poll?.allowMultiple) {
      setSelected([optionId]);
      return;
    }
    setSelected((current) => current.includes(optionId)
      ? current.filter((id) => id !== optionId)
      : [...current, optionId]);
  }

  function submitVote() {
    if (!poll || selected.length === 0 || !signedIn) return;
    startTransition(async () => {
      const result = await castPollVote({ postId, optionIds: selected });
      if (!result.ok) {
        setNotice(result.message ?? "We couldn't record your vote.");
        return;
      }
      if (result.poll) setPoll(result.poll);
      setSelected([]);
      setNotice(result.message ?? "Vote recorded.");
    });
  }

  if (!poll) return <div className="poll-card"><p>This poll is unavailable.</p></div>;

  return (
    <section className="poll-card" aria-label="Poll">
      <div className="poll-options" role="group" aria-label={poll.allowMultiple ? "Choose one or more options" : "Choose an option"}>
        {poll.options.map((option) => {
          const percent = poll.totalVotes > 0 ? Math.round(option.votes / poll.totalVotes * 100) : 0;
          const chosen = canVote ? selected.includes(option.id) : option.votedByMe;
          return <button className="poll-option" type="button" key={option.id} aria-pressed={chosen}
            disabled={!canVote || pending} onClick={() => toggleOption(option.id)}>
            {poll.totalVotes > 0 && <span className="poll-option-progress" style={{ width: `${percent}%` }} aria-hidden="true" />}
            <span className="poll-option-label">{option.label}</span>
            {(hasVoted || poll.closed) && <span className="poll-option-count">{percent}% · {option.votes}</span>}
          </button>;
        })}
      </div>
      <div className="poll-card-footer">
        {!signedIn && <a href={`/auth?mode=login&returnTo=${encodeURIComponent("/feed")}`}>Sign in to vote</a>}
        {canVote && <button type="button" onClick={submitVote} disabled={pending || selected.length === 0}>{pending ? "Submitting…" : "Vote"}</button>}
        {poll.closed && <span>Poll closed</span>}
        {!poll.closed && poll.closesAt && <span>Closes {new Date(poll.closesAt).toLocaleDateString()}</span>}
        <span>{poll.totalVotes} {poll.totalVotes === 1 ? "vote" : "votes"}</span>
      </div>
      {poll.allowMultiple && <p className="poll-helper">Multiple choices are allowed; percentages may add up to more than 100%.</p>}
      {notice && <p className="poll-notice" role="status">{notice}</p>}
    </section>
  );
}
