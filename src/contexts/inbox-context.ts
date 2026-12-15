import { createContext } from "react";
import type { InboxConversation } from "../data/inbox";

export type InboxContextValue = {
  conversations: InboxConversation[];
  markRead: (conversationId: string) => void;
  sendMessage: (conversationId: string, text: string) => void;
  acceptRequest: (conversationId: string) => void;
  declineRequest: (conversationId: string) => void;
  startConversation: (contact: { id: string; name: string; handle: string; initials: string; topic: string }) => string;
  toggleMute: (conversationId: string) => void;
  reportConversation: (conversationId: string) => void;
};

export const InboxContext = createContext<InboxContextValue | null>(null);
