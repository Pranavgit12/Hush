import type { LucideIcon } from "lucide-react";
import { BedDouble, EyeOff, Flame, GraduationCap, Heart, Megaphone } from "lucide-react";

export type SpotlightMood = "rose" | "amber" | "plum" | "blue" | "green" | "stone";

export type SpotlightPost = {
  id: string;
  category: string;
  title: string;
  username: string;
  glyph: string;
  time: string;
  likes: number;
  comments: number;
  hot?: boolean;
  icon: LucideIcon;
  mood: SpotlightMood;
};

export const spotlightPosts: SpotlightPost[] = [
  {
    id: "crush-confession",
    category: "Crush Confession",
    title: "Okay, I have a crush on someone from my class but I think he has absolutely no idea 😭",
    username: "Hidden Voice #204",
    glyph: "◐",
    time: "2h ago",
    likes: 128,
    comments: 24,
    hot: true,
    icon: Heart,
    mood: "rose",
  },
  {
    id: "campus-gossip",
    category: "Campus Gossip",
    title: "Not naming anyone, but some people act completely different in front of teachers 💀",
    username: "Off The Record #321",
    glyph: "✦",
    time: "1h ago",
    likes: 96,
    comments: 31,
    hot: true,
    icon: Flame,
    mood: "amber",
  },
  {
    id: "teacher-confession",
    category: "Teacher Confession",
    title: "Is it just me or does that one teacher have a completely different personality outside class?",
    username: "Anonymous #087",
    glyph: "☾",
    time: "3h ago",
    likes: 73,
    comments: 15,
    icon: GraduationCap,
    mood: "plum",
  },
  {
    id: "hostel-roommate",
    category: "Hostel / Roommate",
    title: "Roommate update: Bro has been on a 3-hour phone call every night. I think I'm living in someone else's relationship.",
    username: "Quiet Signal #118",
    glyph: "◇",
    time: "45m ago",
    likes: 42,
    comments: 18,
    icon: BedDouble,
    mood: "blue",
  },
  {
    id: "secret-confession",
    category: "Secret Confession",
    title: "I've been pretending to understand everything in lectures for an entire semester.",
    username: "Almost Said It #142",
    glyph: "✶",
    time: "2h ago",
    likes: 54,
    comments: 12,
    icon: EyeOff,
    mood: "green",
  },
  {
    id: "unfiltered-opinion",
    category: "Unfiltered Opinion",
    title: "Unpopular opinion: Half the attendance in this college is just people physically existing.",
    username: "Curious Mind #086",
    glyph: "△",
    time: "15m ago",
    likes: 156,
    comments: 48,
    hot: true,
    icon: Megaphone,
    mood: "stone",
  },
];
