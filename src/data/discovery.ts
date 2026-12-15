export type FeedKind = "post" | "question" | "poll" | "moment" | "visual";

export interface FeedPost {
  id: string;
  kind: FeedKind;
  alias: string;
  initials: string;
  community: string;
  topic: string;
  time: string;
  title: string;
  body: string;
  tags: string[];
  likes: number;
  following: boolean;
  replies: { alias: string; text: string }[];
  roomMoment?: string;
  media?: { label: string; scene: "evening" | "greenhouse" };
  options?: { text: string; votes: number }[];
}

export interface DiscoveryRoom {
  id: string;
  name: string;
  topic: string;
  category: string;
  description: string;
  members: number;
  activity: string;
  initials: string;
}

export interface DiscoveryPerson {
  id: string;
  name: string;
  handle: string;
  note: string;
  initials: string;
  topic: string;
}

export const samplePosts: FeedPost[] = [
  {
    id: "post-final-year",
    kind: "post",
    alias: "Quiet Sunflower",
    initials: "QS",
    community: "SMRU Hyderabad",
    topic: "Campus life",
    time: "12 min ago",
    title: "Does anyone else feel completely lost in final year?",
    body: "Everyone around me seems to have placements, plans and five-year goals. I am still trying to work out what I am actually good at. It feels isolating even when campus is crowded.",
    tags: ["finalyear", "careers", "realtalk"],
    likes: 186,
    following: true,
    replies: [{ alias: "Blue Comet", text: "You are not late. A lot of people are just better at looking sorted in public." }],
  },
  {
    id: "post-internship",
    kind: "question",
    alias: "Blue Comet",
    initials: "BC",
    community: "Placement Prep",
    topic: "Placements",
    time: "28 min ago",
    title: "Can I get a decent internship with no previous experience?",
    body: "I know basic JavaScript and have built two small projects, but my CV looks empty compared with everyone else.",
    tags: ["internships", "coding"],
    likes: 92,
    following: true,
    replies: [{ alias: "Orbit Fox", text: "Yes. Turn your two projects into short case studies. Show the problem, decisions and result." }],
  },
  {
    id: "post-campus-poll",
    kind: "poll",
    alias: "Orbit Fox",
    initials: "OF",
    community: "SMRU Hyderabad",
    topic: "Campus Pulse",
    time: "1 hr ago",
    title: "What is the biggest campus problem right now?",
    body: "",
    tags: [],
    likes: 44,
    following: false,
    replies: [],
    options: [
      { text: "Placement transparency", votes: 128 },
      { text: "Hostel facilities", votes: 87 },
      { text: "Club politics", votes: 64 },
      { text: "Event quality", votes: 39 },
    ],
  },
  {
    id: "post-study-room",
    kind: "moment",
    alias: "Maple Kite",
    initials: "MK",
    community: "Study, softly",
    topic: "Room moment",
    time: "2 hr ago",
    title: "We took a proper lunch break today.",
    body: "Nobody talked about deadlines for twenty minutes. It was exactly what the afternoon needed.",
    tags: ["smallwins", "studybreak"],
    likes: 31,
    following: false,
    roomMoment: "A gentle check-in from Study, softly",
    replies: [{ alias: "Quiet Sunflower", text: "Adding this to my list of things to try tomorrow." }],
  },
  {
    id: "post-evening-light",
    kind: "visual",
    alias: "Quiet Sunflower",
    initials: "QS",
    community: "SMRU Hyderabad",
    topic: "Small things",
    time: "3 hr ago",
    title: "The last bit of light on the library steps.",
    body: "A reminder that not every day needs a grand ending.",
    tags: ["campusmoments"],
    likes: 74,
    following: true,
    media: { label: "Evening light over the library steps", scene: "evening" },
    replies: [],
  },
  {
    id: "post-greenhouse",
    kind: "post",
    alias: "Orbit Fox",
    initials: "OF",
    community: "Make room",
    topic: "Creative corner",
    time: "5 hr ago",
    title: "Made a little room for a new idea.",
    body: "An unfinished sketch, a cup of tea, and no plan to turn it into anything just yet.",
    tags: ["makeforfun", "creative"],
    likes: 58,
    following: false,
    media: { label: "A sunlit green corner with a sketchbook", scene: "greenhouse" },
    replies: [{ alias: "Blue Comet", text: "The best ideas usually start like this." }],
  },
];

export const sampleRooms: DiscoveryRoom[] = [
  {
    id: "room-study",
    name: "Study, softly",
    topic: "Study routines, deadlines and small wins.",
    category: "Study",
    description: "A gentle corner for co-working check-ins, study rituals, and the occasional reminder to take a break.",
    members: 248,
    activity: "A few notes today",
    initials: "SS",
  },
  {
    id: "room-careers",
    name: "The in-between",
    topic: "Career questions without the pressure.",
    category: "Careers",
    description: "Talk through internships, first jobs, changing plans, and the parts of career advice people leave out.",
    members: 186,
    activity: "12 conversations this week",
    initials: "IB",
  },
  {
    id: "room-campus",
    name: "Campus, honestly",
    topic: "Everyday life around SMRU.",
    category: "Campus life",
    description: "A shared place for campus recommendations, everyday questions, and making a big place feel smaller.",
    members: 412,
    activity: "New conversations today",
    initials: "CH",
  },
  {
    id: "room-makers",
    name: "Make room",
    topic: "Creative projects, feedback and ideas.",
    category: "Creative",
    description: "Bring a half-formed idea, a finished project, or just a curiosity. Feedback stays kind and constructive.",
    members: 93,
    activity: "5 conversations this week",
    initials: "MR",
  },
];

export const samplePeople: DiscoveryPerson[] = [
  { id: "person-sunflower", name: "Quiet Sunflower", handle: "@quiet.sunflower", note: "Learning to take the long way around.", initials: "QS", topic: "Campus life" },
  { id: "person-blue-comet", name: "Blue Comet", handle: "@blue.comet", note: "Building small things. Asking bigger questions.", initials: "BC", topic: "Placements" },
  { id: "person-orbit-fox", name: "Orbit Fox", handle: "@orbit.fox", note: "A little curious about everything.", initials: "OF", topic: "Campus Pulse" },
  { id: "person-maple", name: "Maple Kite", handle: "@maple.kite", note: "Finding better ways to make room for a break.", initials: "MK", topic: "Study routines" },
  { id: "person-ren", name: "Ren Willow", handle: "@ren.willow", note: "Making things without needing a reason.", initials: "RW", topic: "Creative corner" },
];

export const sampleReel = {
  id: "reel-campus-evening",
  creator: "Orbit Fox",
  initials: "OF",
  caption: "The campus gets quieter just before sunset. Here's your reminder to take the long way back.",
  topic: "A small pause",
  duration: "0:18",
  durationSeconds: 18,
  scene: "evening",
  comments: [{ alias: "Quiet Sunflower", text: "This feels like the end of a good day." }],
};

export const sampleReels = [
  sampleReel,
  {
    id: "reel-library-rain",
    creator: "Quiet Sunflower",
    initials: "QS",
    caption: "Rain against the library windows, and one more chapter before heading home.",
    topic: "Study rituals",
    duration: "0:15",
    durationSeconds: 15,
    scene: "rain",
    comments: [{ alias: "Maple Kite", text: "The softest kind of study soundtrack." }],
  },
  {
    id: "reel-open-sketchbook",
    creator: "Blue Comet",
    initials: "BC",
    caption: "A blank page is still a beginning. Here's a tiny reminder to make things just because.",
    topic: "Creative corner",
    duration: "0:21",
    durationSeconds: 21,
    scene: "sketch",
    comments: [{ alias: "Orbit Fox", text: "Keeping this thought for later." }],
  },
];
