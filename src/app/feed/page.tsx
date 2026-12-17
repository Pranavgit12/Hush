import Link from "next/link";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import type { PublicFeedPost } from "../../domain/public-feed";
import { PublicFeedClient } from "./public-feed-client";
import { PostComposer } from "./composer";
import { attachFeedContent } from "../../lib/feed/attach-content";
import { loadActiveStories } from "../../lib/media/story-feed";
import { StoryRail } from "../stories/story-rail";
import type { ActiveStory } from "../../domain/stories";

const PAGE_SIZE = 20;
export const dynamic = "force-dynamic";

export default async function PublicFeedPage() {
  const supabase = await createSupabaseServerClient();
  let posts: PublicFeedPost[] = [];
  let loadError: string | undefined;
  let signedIn = false;
  let stories: ActiveStory[] = [];
  if (!supabase) {
    loadError = "Connect Hush to Supabase to load campus conversations.";
  } else {
    const { data: { user } } = await supabase.auth.getUser();
    signedIn = Boolean(user);
    stories = await loadActiveStories(supabase);
    const { data, error } = await supabase.rpc("get_public_feed", {
      p_before_published_at: null,
      p_before_id: null,
      p_limit: PAGE_SIZE,
      p_following_only: false,
    });
    posts = error || !data ? [] : await attachFeedContent(supabase, data as PublicFeedPost[]);
    if (error) loadError = "The campus feed is temporarily unavailable. Please try again later.";
  }

  return (
    <div className="live-feed-page">
      <header className="live-feed-header">
        <Link href="/" aria-label="Hush home">hush</Link>
        <nav aria-label="Feed actions">
          <Link href="/communities">Communities</Link>
          <Link href="/rooms">Rooms</Link>
          <Link href="/install">Install</Link>
          <Link href="/auth?mode=login">Sign in</Link>
        </nav>
      </header>
      <div className="live-feed-content">
        <StoryRail initialStories={stories} signedIn={signedIn} />
      <PublicFeedClient
        composer={<PostComposer signedIn={signedIn} />}
        signedIn={signedIn}
        initialMode="discovery"
        initialPosts={posts}
        hasMore={!loadError && posts.length === PAGE_SIZE}
        error={loadError}
      />
      </div>
    </div>
  );
}

