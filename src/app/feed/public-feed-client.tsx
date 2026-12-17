"use client";

import { useState, useTransition } from "react";
import type { ReactNode } from "react";
import type { FeedCursor, FeedMode, PublicFeedPost } from "../../domain/public-feed";
import { loadMorePublicFeed, loadPublicFeed, setFollowByUsername, setPostBookmark, setPostLike } from "./actions";
import { PostComments } from "./comments";
import { PollCard } from "./poll-card";
import { ReportControl } from "../reports/report-control";

export function PublicFeedClient({
  composer,
  initialMode,
  communityId,
  heading = "Campus conversations",
  description = "Posts from students and communities, with anonymous identities kept private.",
  signedIn,
  initialPosts,
  hasMore: initialHasMore,
  error: initialError,
}: {
  initialPosts: PublicFeedPost[];
  composer: ReactNode;
  initialMode: FeedMode;
  communityId?: string;
  heading?: string;
  description?: string;
  signedIn: boolean;
  hasMore: boolean;
  error?: string;
}) {
  const [posts, setPosts] = useState(initialPosts);
  const [mode, setMode] = useState(initialMode);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [error, setError] = useState(initialError);
  const [pending, startTransition] = useTransition();
  const [liked, setLiked] = useState(() => new Set(initialPosts.filter((post) => post.liked_by_me).map((post) => post.id)));
  const [followed, setFollowed] = useState(() => new Set(initialPosts.filter((post) => post.followed_by_me).map((post) => post.author_label)));
  const [bookmarked, setBookmarked] = useState(() => new Set(initialPosts.filter((post) => post.bookmarked_by_me).map((post) => post.id)));

  function loadMore() {
    const last = posts[posts.length - 1];
    if (!last) return;
    const cursor: FeedCursor = { publishedAt: last.published_at, id: last.id };
    startTransition(async () => {
      const result = await loadMorePublicFeed(cursor, mode, communityId);
      setError(result.error);
      if (result.posts.length) {
        setPosts((current) => [...current, ...result.posts]);
        setLiked((current) => {
          const updated = new Set(current);
          result.posts.forEach((post) => { if (post.liked_by_me) updated.add(post.id); });
          return updated;
        });
        setBookmarked((current) => {
          const updated = new Set(current);
          result.posts.forEach((post) => { if (post.bookmarked_by_me) updated.add(post.id); });
          return updated;
        });
        setHasMore(result.posts.length === 20);
      } else {
        setHasMore(false);
      }
    });
  }

  function selectFeed(nextMode: FeedMode) {
    if (nextMode === mode || pending) return;
    setMode(nextMode);
    setPosts([]);
    setLiked(new Set());
    setFollowed(new Set());
    setBookmarked(new Set());
    setHasMore(false);
    setError(undefined);
    startTransition(async () => {
      const result = await loadPublicFeed(nextMode);
      if (result.error) {
        setError(result.error);
        return;
      }
      setPosts(result.posts);
      setLiked(new Set(result.posts.filter((post) => post.liked_by_me).map((post) => post.id)));
      setFollowed(new Set(result.posts.filter((post) => post.followed_by_me).map((post) => post.author_label)));
      setBookmarked(new Set(result.posts.filter((post) => post.bookmarked_by_me).map((post) => post.id)));
      setHasMore(result.posts.length === 20);
    });
  }

  function toggleFollow(username: string) {
    const next = !followed.has(username);
    setFollowed((current) => {
      const updated = new Set(current);
      if (next) updated.add(username); else updated.delete(username);
      return updated;
    });
    startTransition(async () => {
      const result = await setFollowByUsername({ username, following: next });
      if (!result.ok) {
        setFollowed((current) => {
          const updated = new Set(current);
          if (next) updated.delete(username); else updated.add(username);
          return updated;
        });
        setError(result.message);
      } else if (!next && mode === "following") {
        setPosts((current) => current.filter((post) => post.author_label !== username));
      }
    });
  }

  function toggleLike(postId: string) {
    const next = !liked.has(postId);
    setLiked((current) => {
      const updated = new Set(current);
      if (next) updated.add(postId); else updated.delete(postId);
      return updated;
    });
    startTransition(async () => {
      const result = await setPostLike({ postId, liked: next });
      if (!result.ok) {
        setLiked((current) => {
          const updated = new Set(current);
          if (next) updated.delete(postId); else updated.add(postId);
          return updated;
        });
        setError(result.message);
      } else {
        setPosts((current) => current.map((post) => post.id === postId
          ? { ...post, like_count: Math.max(0, post.like_count + (next ? 1 : -1)), liked_by_me: next }
          : post));
      }
    });
  }

  function toggleBookmark(postId: string) {
    const next = !bookmarked.has(postId);
    setBookmarked((current) => {
      const updated = new Set(current);
      if (next) updated.add(postId); else updated.delete(postId);
      return updated;
    });
    startTransition(async () => {
      const result = await setPostBookmark({ postId, bookmarked: next });
      if (!result.ok) {
        setBookmarked((current) => {
          const updated = new Set(current);
          if (next) updated.delete(postId); else updated.add(postId);
          return updated;
        });
        setError(result.message);
      } else if (!next && mode === "saved") {
        setPosts((current) => current.filter((post) => post.id !== postId));
      }
    });
  }

  return (
    <main className="live-feed">
      <span className="live-feed-eyebrow">Campus, in real time</span>
      <h1>{heading}</h1>
      <p className="live-feed-intro">{description}</p>
      {mode !== "community" && <nav className="live-feed-tabs" aria-label="Choose feed">
        <button type="button" aria-pressed={mode === "discovery"} disabled={pending} onClick={() => selectFeed("discovery")}>Discovery</button>
        <button type="button" aria-pressed={mode === "following"} disabled={pending} onClick={() => selectFeed("following")}>Following</button>
        {signedIn && <button type="button" aria-pressed={mode === "saved"} disabled={pending} onClick={() => selectFeed("saved")}>Saved</button>}
      </nav>}
      {composer}
      {error && <p className="live-feed-notice" role="status">{error}</p>}
      {!error && posts.length === 0 && (
        <div className="live-feed-empty">
          <h2>{mode === "saved" ? "No saved posts yet" : mode === "following" ? "Your Following feed is quiet" : "No conversations yet"}</h2>
          <p>When students share public posts, they’ll appear here.</p>
        </div>
      )}
      <section className="live-feed-list" aria-label="Campus conversations" aria-live="polite">
        {posts.map((post) => (
          <article className="live-feed-post" key={post.id}>
            <div className="live-feed-post-meta">
              <span>{post.author_label}</span>
              {signedIn && post.can_follow_author && <button className="live-feed-follow" type="button" aria-pressed={followed.has(post.author_label)} disabled={pending} onClick={() => toggleFollow(post.author_label)}>{followed.has(post.author_label) ? "Following" : "Follow"}</button>}
              <time dateTime={post.published_at}>{new Date(post.published_at).toISOString().slice(0, 16).replace("T", " ")}</time>
              {post.is_anonymous && <span className="live-feed-anonymous">Anonymous</span>}
            </div>
            <p>{post.body}</p>
            {post.post_type === "poll" && <PollCard postId={post.id} initialPoll={post.poll} signedIn={signedIn} />}
            {post.media.length > 0 && <div className="live-feed-media" aria-label="Post media">
              {post.media.map((media) => media.mime_type.startsWith("video/")
                ? <video key={media.id} controls playsInline preload="metadata" src={media.signed_url} aria-label="Video attached to post" />
                : <img key={media.id} src={media.signed_url} alt={post.body.slice(0, 180) || "Photo attached to post"} loading="lazy" decoding="async" />)}
            </div>}
            <div className="live-feed-post-counts">
              <button className="live-feed-like" type="button" aria-pressed={liked.has(post.id)} disabled={pending} onClick={() => toggleLike(post.id)}>
                {post.like_count} {post.like_count === 1 ? "like" : "likes"} · {liked.has(post.id) ? "Liked" : "Like"}
              </button>
              {signedIn && <button className="live-feed-save" type="button" aria-pressed={bookmarked.has(post.id)} disabled={pending} onClick={() => toggleBookmark(post.id)}>{bookmarked.has(post.id) ? "Saved" : "Save"}</button>}
              <span>{post.comment_count} {post.comment_count === 1 ? "reply" : "replies"}</span>
              <span>{post.post_type}</span>
            </div>
            <ReportControl targetType="post" targetId={post.id} signedIn={signedIn} />
            <PostComments postId={post.id} signedIn={signedIn} onCommentAdded={() => {
              setPosts((current) => current.map((item) => item.id === post.id ? { ...item, comment_count: item.comment_count + 1 } : item));
            }} />
          </article>
        ))}
      </section>
      {hasMore && !error && (
        <button className="live-feed-more" disabled={pending} onClick={loadMore} type="button">
          {pending ? "Loading…" : "Load more conversations"}
        </button>
      )}
    </main>
  );
}

