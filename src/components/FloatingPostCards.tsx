import { spotlightPosts } from "../data/spotlightPosts";
import { PostCard } from "./PostCard";

export function FloatingPostCards({ onOpen, focusedPost = "" }: {
  onOpen: (postId: string) => void;
  focusedPost?: string;
}) {
  return (
    <div
      className="floating-posts"
      id="spotlight"
      role="group"
      aria-label="Sample anonymous posts from the HUSH campus feed"
    >
      <div className="floating-post-track">
        {spotlightPosts.map((post, index) => (
          <PostCard
            key={post.id}
            post={post}
            index={index}
            isFocused={focusedPost === post.id}
            onOpen={onOpen}
            domId={`spotlight-${post.id}`}
          />
        ))}
      </div>
    </div>
  );
}
