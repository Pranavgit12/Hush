import type { LucideIcon } from "lucide-react";
import { Flame, Heart, House, MessageCircle, TrendingUp } from "lucide-react";

export type SpotlightPost = {
  id: string;
  category: string;
  title: string;
  username: string;
  department?: string;
  time: string;
  likes: number;
  comments: number;
  hot?: boolean;
  icon?: LucideIcon;
  mood: "rose" | "stone" | "amber" | "plum" | "blue" | "green";
};

export const spotlightPosts: SpotlightPost[] = [
  {
    id: "secret-crush",
    category: "CRUSHES",
    title: "There's a guy in my class I secretly wait to see every morning. He doesn't even know I exist 😭",
    username: "Hidden Voice #204",
    department: "CSE",
    time: "12 min ago",
    likes: 284,
    comments: 46,
    hot: true,
    icon: Heart,
    mood: "rose",
  },
  {
    id: "room-search",
    category: "ROOMMATES & HOUSING",
    title: "URGENT: Anyone knows a decent room near campus? Looking for a shared flat or PG. Budget ₹5–7k. DM me!",
    username: "Quiet Signal #071",
    department: "MBA",
    time: "28 min ago",
    likes: 38,
    comments: 19,
    icon: House,
    mood: "stone",
  },
  {
    id: "campus-tea",
    category: "CAMPUS TEA",
    title: "Bro, the amount of drama happening in this college could literally have its own Netflix series 💀",
    username: "Off The Record #318",
    time: "34 min ago",
    likes: 512,
    comments: 83,
    hot: true,
    icon: Flame,
    mood: "amber",
  },
  {
    id: "confession",
    category: "CONFESSIONS",
    title: "I have a crush on someone from another department. We keep making eye contact in the canteen. WHAT NOW?",
    username: "Almost Said It #142",
    department: "ECE",
    time: "1 hr ago",
    likes: 167,
    comments: 52,
    icon: Heart,
    mood: "plum",
  },
  {
    id: "rant",
    category: "RANTS",
    title: "Some professors give assignments like we have 48 hours in a day and no other subjects.",
    username: "Deadline Survivor #509",
    department: "Design",
    time: "2 hr ago",
    likes: 391,
    comments: 64,
    hot: true,
    icon: MessageCircle,
    mood: "blue",
  },
  {
    id: "mystery-post",
    category: "TRENDING",
    title: "Someone in this college has the biggest secret and I genuinely need to know the full story.",
    username: "Curious Mind #086",
    time: "3 hr ago",
    likes: 629,
    comments: 107,
    hot: true,
    icon: TrendingUp,
    mood: "green",
  },
];
