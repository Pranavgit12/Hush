"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { setCommunityMembership } from "../feed/actions";

export type CommunitySummary = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
};

export function CommunityDirectory({ communities, joinedIds: initialJoined, signedIn }: {
  communities: CommunitySummary[];
  joinedIds: string[];
  signedIn: boolean;
}) {
  const [joinedIds, setJoinedIds] = useState(() => new Set(initialJoined));
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();

  function toggleMembership(communityId: string) {
    const joined = !joinedIds.has(communityId);
    setJoinedIds((current) => {
      const updated = new Set(current);
      if (joined) updated.add(communityId); else updated.delete(communityId);
      return updated;
    });
    setNotice("");
    startTransition(async () => {
      const result = await setCommunityMembership({ communityId, joined });
      if (!result.ok) {
        setJoinedIds((current) => {
          const updated = new Set(current);
          if (joined) updated.delete(communityId); else updated.add(communityId);
          return updated;
        });
        setNotice(result.message ?? "We couldn't update your membership.");
      }
    });
  }

  return (
    <>
      {notice && <p className="community-notice" role="status">{notice}</p>}
      {communities.length === 0 ? (
        <div className="community-empty"><h2>Communities are getting ready</h2><p>Check back soon for student led discussions.</p></div>
      ) : (
        <section className="community-grid" aria-label="Public communities">
          {communities.map((community) => {
            const joined = joinedIds.has(community.id);
            return (
              <article className="community-card" key={community.id}>
                <span className="community-category">{community.category}</span>
                <h2><Link href={`/communities/${community.slug}`}>{community.name}</Link></h2>
                <p>{community.description}</p>
                <div className="community-card-actions">
                  <Link href={`/communities/${community.slug}`}>Open discussions</Link>
                  {signedIn ? (
                    <button type="button" disabled={pending} aria-pressed={joined} onClick={() => toggleMembership(community.id)}>
                      {joined ? "Joined" : "Join"}
                    </button>
                  ) : <Link href="/auth?mode=login&returnTo=%2Fcommunities">Sign in to join</Link>}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </>
  );
}
