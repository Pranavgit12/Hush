import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Heart, MessageCircle, Flame } from "lucide-react";

export function FeedPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionToken = searchParams.get("session");

  useEffect(() => {
    if (sessionToken) return;
    navigate("/auth?mode=login");
  }, [sessionToken, navigate]);

  const [posts, setPosts] = useState<Array<{
    id: string;
    category: string;
    title: string;
    username: string;
    department?: string;
    time: string;
    likes: number;
    comments: number;
    hot?: boolean;
  }>>([]);

  useEffect(() => {
    async function loadPosts() {
      const resp = await fetch("/feed?session=" + sessionToken, { credentials: "include" });
      const data = await resp.json();
      if (data.posts) setPosts(data.posts);
    }
    loadPosts();
  }, [sessionToken]);

  if (!sessionToken) return null;

  return (
    <main className="feed-page">
      <h1 className="feed-page-header">Your Campus Feed</h1>
      <div className="feed-posts">
        {posts.length === 0 && <p>Loading posts…</p>}
        {posts.map((post) => (
          <article key={post.id} className="feed-post-card">
            <div className="feed-post-header">
              <span className="feed-post-avatar" aria-hidden="true">
                {post.username.slice(-3, -2)}
              </span>
              <span className="feed-post-author">
                <strong>{post.username}</strong>
                {post.department && <small>{post.department} · Campus feed</small>}
              </span>
              <time>{post.time}</time>
            </div>
            <div className="feed-post-content">{post.title}</div>
            <div className="feed-post-meta">
              <span><Heart size={14} aria-hidden="true" /> {post.likes}</span>
              <span><MessageCircle size={14} aria-hidden="true" /> {post.comments}</span>
              {post.hot && <span className="post-hot"><Flame size={12} aria-hidden="true" /> HOT</span>}
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
