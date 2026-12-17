"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { setCommunityMembership } from "../feed/actions";
import { CommunityComposer } from "./community-composer";

export function CommunityMembership({ communityId, communitySlug, signedIn, initialJoined }: {
  communityId: string;
  communitySlug: string;
  signedIn: boolean;
  initialJoined: boolean;
}) {
  const [joined, setJoined] = useState(initialJoined);
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();
  if (!signedIn) return <p className="community-signin"><Link href={`/auth?mode=login&returnTo=${encodeURIComponent(`/communities/${communitySlug}`)}`}>Sign in</Link> to join and post in this community.</p>;

  function toggle() {
    const next = !joined;
    setJoined(next);
    setNotice("");
    startTransition(async () => {
      const result = await setCommunityMembership({ communityId, joined: next });
      if (!result.ok) {
        setJoined(!next);
        setNotice(result.message ?? "We couldn't update your membership.");
      } else {
        window.location.reload();
      }
    });
  }

  return (
    <div className="community-controls">
      <div className="community-membership">
        <button type="button" disabled={pending} aria-pressed={joined} onClick={toggle}>{joined ? "Joined · Leave" : "Join community"}</button>
        {notice && <p role="status">{notice}</p>}
      </div>
      {joined && <CommunityComposer communityId={communityId} />}
    </div>
  );
}
