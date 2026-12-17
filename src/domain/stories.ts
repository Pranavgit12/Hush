export type StoryVisibility = "everyone" | "followers" | "college" | "close_friends";

export type ActiveStory = {
  story_id: string;
  media_id: string;
  mime_type: string;
  author_label: string;
  caption: string;
  visibility: StoryVisibility;
  created_at: string;
  expires_at: string;
  viewed_by_me: boolean;
  is_mine: boolean;
  signed_url: string;
};

export const STORY_REACTIONS = ["❤️", "😂", "🔥", "👏", "😮"] as const;
export type StoryReaction = typeof STORY_REACTIONS[number];
