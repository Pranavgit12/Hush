import Link from "next/link";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { CommunityDirectory, type CommunitySummary } from "./community-directory";

export const dynamic = "force-dynamic";

export default async function CommunitiesPage() {
  const supabase = await createSupabaseServerClient();
  let communities: CommunitySummary[] = [];
  let joinedIds: string[] = [];
  let signedIn = false;
  let unavailable: boolean;
  if (!supabase) {
    unavailable = true;
  } else {
    const [{ data, error }, { data: { user } }] = await Promise.all([
      supabase.from("communities").select("id,slug,name,description,category").eq("is_active", true).eq("is_private", false).order("category").order("name").limit(100),
      supabase.auth.getUser(),
    ]);
    communities = error || !data ? [] : data as CommunitySummary[];
    unavailable = Boolean(error);
    signedIn = Boolean(user);
    if (user) {
      const { data: memberships } = await supabase.from("community_members").select("community_id").eq("user_id", user.id);
      joinedIds = memberships?.map((row) => row.community_id) ?? [];
    }
  }

  return (
    <main className="communities-page">
      <header className="live-feed-header"><Link href="/" aria-label="Hush home">hush</Link><nav><Link href="/feed">Feed</Link><Link href="/rooms">Rooms</Link><Link href="/install">Install</Link></nav></header>
      <section className="communities-main">
        <span className="live-feed-eyebrow">Find your people</span>
        <h1>Communities</h1>
        <p className="live-feed-intro">Small corners for the things students build, learn, and care about.</p>
        {unavailable ? <p className="live-feed-notice" role="status">Connect Hush to Supabase to browse communities.</p> : <CommunityDirectory communities={communities} joinedIds={joinedIds} signedIn={signedIn} />}
      </section>
    </main>
  );
}
