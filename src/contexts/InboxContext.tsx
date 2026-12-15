import { useCallback, useMemo, useState, type PropsWithChildren } from "react";
import { initialConversations, type InboxConversation } from "../data/inbox";
import { InboxContext, type InboxContextValue } from "./inbox-context";

function currentTime() {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date());
}

export function InboxProvider({ children }: PropsWithChildren) {
  const [conversations, setConversations] = useState(initialConversations);

  const markRead = useCallback((conversationId: string) => {
    setConversations((items) => items.map((item) => item.id === conversationId && item.unread
      ? { ...item, unread: false }
      : item));
  }, []);

  const sendMessage = useCallback((conversationId: string, text: string) => {
    const message = {
      id: `message-${Date.now()}`,
      sender: "you" as const,
      text,
      time: currentTime(),
    };
    setConversations((items) => items.map((item) => item.id === conversationId
      ? { ...item, messages: [...item.messages, message], preview: text, updatedAt: "now", unread: false }
      : item));
  }, []);

  const acceptRequest = useCallback((conversationId: string) => {
    setConversations((items) => items.map((item) => item.id === conversationId
      ? { ...item, folder: "messages", unread: false }
      : item));
  }, []);

  const declineRequest = useCallback((conversationId: string) => {
    setConversations((items) => items.filter((item) => item.id !== conversationId));
  }, []);

  const startConversation = useCallback((contact: { id: string; name: string; handle: string; initials: string; topic: string }) => {
    const existing = conversations.find((item) => item.contactId === contact.id);
    if (existing) return existing.id;
    const id = `inbox-${contact.id}`;
    const conversation: InboxConversation = {
      id,
      contactId: contact.id,
      name: contact.name,
      handle: contact.handle,
      initials: contact.initials,
      topic: contact.topic,
      folder: "messages",
      unread: false,
      muted: false,
      reported: false,
      preview: "Start a quiet conversation",
      updatedAt: "New",
      messages: [],
    };
    setConversations((items) => [conversation, ...items]);
    return id;
  }, [conversations]);

  const toggleMute = useCallback((conversationId: string) => {
    setConversations((items) => items.map((item) => item.id === conversationId ? { ...item, muted: !item.muted } : item));
  }, []);

  const reportConversation = useCallback((conversationId: string) => {
    setConversations((items) => items.map((item) => item.id === conversationId ? { ...item, reported: true } : item));
  }, []);

  const value = useMemo<InboxContextValue>(() => ({
    conversations,
    markRead,
    sendMessage,
    acceptRequest,
    declineRequest,
    startConversation,
    toggleMute,
    reportConversation,
  }), [acceptRequest, conversations, declineRequest, markRead, reportConversation, sendMessage, startConversation, toggleMute]);

  return <InboxContext.Provider value={value}>{children}</InboxContext.Provider>;
}
