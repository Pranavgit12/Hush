export type InboxFolder = "messages" | "requests";

export interface InboxMessage {
  id: string;
  sender: "you" | "them";
  text: string;
  time: string;
}

export interface InboxConversation {
  id: string;
  contactId: string;
  name: string;
  handle: string;
  initials: string;
  topic: string;
  folder: InboxFolder;
  unread: boolean;
  muted: boolean;
  reported: boolean;
  preview: string;
  updatedAt: string;
  messages: InboxMessage[];
}

export const initialConversations: InboxConversation[] = [
  {
    id: "inbox-dani",
    contactId: "person-sunflower",
    name: "Quiet Sunflower",
    handle: "@quiet.sunflower",
    initials: "QS",
    topic: "Campus life",
    folder: "messages",
    unread: true,
    muted: false,
    reported: false,
    preview: "Thank you for making space for this.",
    updatedAt: "12 min",
    messages: [
      { id: "dani-1", sender: "them", text: "Hey, I appreciated your thought in the campus conversation earlier.", time: "9:18 AM" },
      { id: "dani-2", sender: "you", text: "I'm glad it found you at the right moment.", time: "9:26 AM" },
      { id: "dani-3", sender: "them", text: "Thank you for making space for this.", time: "9:32 AM" },
    ],
  },
  {
    id: "inbox-blue",
    contactId: "person-blue-comet",
    name: "Blue Comet",
    handle: "@blue.comet",
    initials: "BC",
    topic: "Placements",
    folder: "messages",
    unread: false,
    muted: false,
    reported: false,
    preview: "That project idea sounds promising.",
    updatedAt: "Yesterday",
    messages: [
      { id: "blue-1", sender: "you", text: "I saw your advice about building a case study. It helped me see my project differently.", time: "Yesterday, 4:42 PM" },
      { id: "blue-2", sender: "them", text: "That project idea sounds promising.", time: "Yesterday, 4:48 PM" },
    ],
  },
  {
    id: "request-maple",
    contactId: "person-maple",
    name: "Maple Kite",
    handle: "@maple.kite",
    initials: "MK",
    topic: "Study routines",
    folder: "requests",
    unread: true,
    muted: false,
    reported: false,
    preview: "Would you like to compare notes on study routines?",
    updatedAt: "1 hr",
    messages: [
      { id: "maple-1", sender: "them", text: "Hi, I saw your comment about making space for a proper lunch break. Would you like to compare notes on study routines?", time: "10:02 AM" },
    ],
  },
  {
    id: "request-ren",
    contactId: "person-ren",
    name: "Ren Willow",
    handle: "@ren.willow",
    initials: "RW",
    topic: "Creative corner",
    folder: "requests",
    unread: false,
    muted: false,
    reported: false,
    preview: "I liked your sketchbook prompt.",
    updatedAt: "Monday",
    messages: [
      { id: "ren-1", sender: "them", text: "I liked your sketchbook prompt. It reminded me to make something without turning it into a project.", time: "Monday, 2:16 PM" },
    ],
  },
];
