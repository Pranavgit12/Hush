import { Clock3, Flame, Heart, MessageCircle } from "lucide-react";
import type { CSSProperties } from "react";
import type { SpotlightPost } from "../data/spotlightPosts";

export type PostCardProps = {
  post: SpotlightPost;
  index: number;
  isFocused?: boolean;
  onOpen: (postId: string) => void;
  domId?: string;
};

export function PostCard({ post, index, isFocused = false, onOpen, domId }: PostCardProps) {
  const CategoryIcon = post.icon;

  return (
    <article
      id={domId}
      className={`post-card post-card--${post.id} post-card--mood-${post.mood}${isFocused ? " is-focused" : ""}`}
      style={{ "--post-index": index } as CSSProperties}
    >
      <div className="post-card-motion">
        <header className="post-card-header">
          <span className={`post-avatar post-avatar--${post.mood}`} aria-hidden="true">{post.glyph}</span>
          <span className="post-author">
            <strong>{post.username}</strong>
            <small>Anonymous · Campus feed</small>
          </span>
          <time>{post.time}</time>
        </header>

        <div className="post-card-category">
          <span className="post-category-label">
            <CategoryIcon size={13} aria-hidden="true" />
            {post.category}
          </span>
          {post.hot && (
            <span className="post-hot">
              <Flame size={11} aria-hidden="true" /> Hot
            </span>
          )}
        </div>

        <p className="post-card-copy">{post.title}</p>

        <footer className="post-card-footer">
          <span className="post-reaction" aria-label={`${post.likes} reactions`}>
            <Heart size={13} aria-hidden="true" />
            <span aria-hidden="true">{post.likes}</span>
          </span>
          <span aria-label={`${post.comments} comments`}>
            <MessageCircle size={13} aria-hidden="true" />
            <span aria-hidden="true">{post.comments}</span>
          </span>
          <span className="post-sample">
            <Clock3 size={11} aria-hidden="true" />
            Sample
          </span>
        </footer>
      </div>
      <button
        type="button"
        className="post-card-action"
        onClick={() => onOpen(post.id)}
        aria-label={`Open this anonymous post and join HUSH — ${post.category}: ${post.title}`}
      />
    </article>
  );
}
