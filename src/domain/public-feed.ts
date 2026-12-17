import type { PublicPoll } from "./polls";

export type PublicFeedPost = {
  id: string;
  author_label: string;
  community_id: string | null;
  post_type: string;
  body: string;
  is_anonymous: boolean;
  published_at: string;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
  followed_by_me: boolean;
  can_follow_author: boolean;
  bookmarked_by_me: boolean;
  media: PublicFeedMedia[];
  poll?: PublicPoll | null;
};

export type PublicFeedMedia = {
  id: string;
  mime_type: string;
  width: number | null;
  height: number | null;
  signed_url: string;
};

export type FeedCursor = { publishedAt: string; id: string };
export type FeedMode = "discovery" | "following" | "saved" | "community";

