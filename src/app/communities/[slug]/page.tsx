import Link from "next/link";
import { notFound } from "next/navigation";
import type { PublicFeedPost } from "../../../domain/public-feed";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { PublicFeedClient } from "../../feed/public-feed-client";
import { CommunityMembership } from "../community-membership";
import { attachFeedContent } from "../../../lib/feed/attach-content";
import { ReportControl } from "../../reports/report-control";

export const dynamic = "force-dynamic";

export default async function CommunityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return <main className="communities-page"><header className="live-feed-header"><Link href="/communities">Communities</Link></header><p className="live-feed-notice">Connect Hush to Supabase to open this community.</p></main>;
  }

  const { data: community } = await supabase.from("communities")
    .select("id,slug,name,description,category,rules")
    .eq("slug", slug).eq("is_active", true).eq("is_private", false).maybeSingle();
  if (!community) notFound();

  const { data: { user } } = await supabase.auth.getUser();
  let joined = false;
  if (user) {
    const { data } = await supabase.from("community_members").select("community_id")
      .eq("community_id", community.id).eq("user_id", user.id).maybeSingle();
    joined = Boolean(data);
  }
  const { data, error } = await supabase.rpc("get_community_feed", {
    p_community_id: community.id,
    p_before_published_at: null,
    p_before_id: null,
    p_limit: 20,
  });
  const posts: PublicFeedPost[] = error || !data ? [] : await attachFeedContent(supabase, data as PublicFeedPost[]);

  return (
    <div className="community-feed-page">
      <header className="live-feed-header"><Link href="/communities">← Communities</Link><nav><Link href="/feed">Feed</Link><Link href="/rooms">Rooms</Link></nav></header>
      <section className="community-heading">
        <span className="community-category">{community.category}</span>
        <div><h1>{community.name}</h1><p>{community.description}</p></div>
        <CommunityMembership communityId={community.id} communitySlug={community.slug} signedIn={Boolean(user)} initialJoined={joined} />
        <ReportControl targetType="community" targetId={community.id} signedIn={Boolean(user)} />
      </section>
      {Array.isArray(community.rules) && community.rules.length > 0 && (
        <details className="community-rules"><summary>Community rules</summary><ul>{community.rules.map((rule: unknown, index: number) => <li key={index}>{String(rule)}</li>)}</ul></details>
      )}
      <PublicFeedClient
        composer={null}
        signedIn={Boolean(user)}
        initialMode="community"
        communityId={community.id}
        heading={`${community.name} discussions`}
        description="Explore recent posts. Member only discussions appear after you join. Follow the community rules and keep the conversation respectful."
        initialPosts={posts}
        hasMore={!error && posts.length === 20}
        error={error ? "This community feed is temporarily unavailable." : undefined}
      />
    </div>
  );
}
