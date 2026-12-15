import {
  ArrowLeft, Check, ChevronRight, Flag, Mail, MessageCircle, MoreHorizontal,
  Plus, Search, Send, ShieldCheck, VolumeX, X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { samplePeople } from "../data/discovery";
import type { InboxConversation, InboxFolder } from "../data/inbox";
import { useInbox } from "../hooks/useInbox";

export function InboxPage() {
  const {
    conversations,
    markRead,
    sendMessage,
    acceptRequest,
    declineRequest,
    startConversation,
    toggleMute,
    reportConversation,
  } = useInbox();
  const [folder, setFolder] = useState<InboxFolder>("messages");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeQuery, setComposeQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const composeButtonRef = useRef<HTMLButtonElement>(null);
  const composeSearchRef = useRef<HTMLInputElement>(null);

  const activeConversation = conversations.find((item) => item.id === selectedId) ?? null;
  const visibleConversations = useMemo(() => conversations.filter((item) => {
    if (item.folder !== folder) return false;
    const searchText = `${item.name} ${item.handle} ${item.preview}`.toLocaleLowerCase();
    return searchText.includes(query.trim().toLocaleLowerCase());
  }), [conversations, folder, query]);
  const contacts = useMemo(() => samplePeople.filter((person) => {
    const searchText = `${person.name} ${person.handle} ${person.topic}`.toLocaleLowerCase();
    return searchText.includes(composeQuery.trim().toLocaleLowerCase());
  }), [composeQuery]);

  useEffect(() => {
    if (!menuOpen && !composeOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      if (composeOpen) {
        setComposeOpen(false);
        window.setTimeout(() => composeButtonRef.current?.focus(), 0);
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [composeOpen, menuOpen]);

  function chooseFolder(nextFolder: InboxFolder) {
    setFolder(nextFolder);
    setSelectedId(null);
    setFeedback("");
  }

  function selectConversation(conversation: InboxConversation) {
    setSelectedId(conversation.id);
    markRead(conversation.id);
    setMenuOpen(false);
    setFeedback("");
    setDraft("");
  }

  function sendCurrentMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!activeConversation || !text || activeConversation.folder !== "messages") return;
    sendMessage(activeConversation.id, text);
    setDraft("");
  }

  function chooseContact(person: (typeof samplePeople)[number]) {
    const existing = conversations.find((item) => item.contactId === person.id);
    const conversationId = startConversation(person);
    setFolder(existing?.folder ?? "messages");
    setSelectedId(conversationId);
    setComposeOpen(false);
    setComposeQuery("");
    setFeedback("");
    window.setTimeout(() => document.getElementById("inbox-message-input")?.focus(), 0);
  }

  function acceptCurrentRequest() {
    if (!activeConversation) return;
    acceptRequest(activeConversation.id);
    setFolder("messages");
    setFeedback("Request accepted. This remains a local demo conversation.");
  }

  function declineCurrentRequest() {
    if (!activeConversation) return;
    declineRequest(activeConversation.id);
    setSelectedId(null);
    setFeedback("Request removed from this local demo.");
  }

  function toggleCurrentMute() {
    if (!activeConversation) return;
    toggleMute(activeConversation.id);
    setMenuOpen(false);
    setFeedback(activeConversation.muted ? "Conversation unmuted." : "Conversation muted in this demo.");
  }

  function reportCurrentConversation() {
    if (!activeConversation) return;
    reportConversation(activeConversation.id);
    setMenuOpen(false);
    setFeedback("");
  }

  return (
    <section className={`discovery-page inbox-page${selectedId ? " has-selection" : ""}`}>
      <header className="discovery-heading inbox-heading">
        <span className="eyebrow">A quieter place to talk</span>
        <h1>Inbox</h1>
        <p>Private-feeling conversations, kept in this browser preview.</p>
      </header>

      <div className={`inbox-layout${selectedId ? " has-selection" : ""}`}>
        <section className="glass-card inbox-list-pane" aria-label="Inbox conversations">
          <div className="inbox-list-heading">
            <div><h2>Messages</h2><span>Sample conversations</span></div>
            <button aria-label="Compose message" className="icon-action compose-button" onClick={() => { setComposeOpen(true); setFeedback(""); }} ref={composeButtonRef} type="button"><Plus size={19} aria-hidden="true" /></button>
          </div>
          <label className="inbox-search">
            <Search size={16} aria-hidden="true" />
            <span className="visually-hidden">Search inbox</span>
            <input onChange={(event) => setQuery(event.target.value)} placeholder="Search conversations" type="search" value={query} />
            {query && <button aria-label="Clear inbox search" onClick={() => setQuery("")} type="button"><X size={15} aria-hidden="true" /></button>}
          </label>
          <div className="inbox-folders" role="group" aria-label="Inbox folder">
            <button aria-pressed={folder === "messages"} className={folder === "messages" ? "selected" : ""} onClick={() => chooseFolder("messages")} type="button">Messages</button>
            <button aria-pressed={folder === "requests"} className={folder === "requests" ? "selected" : ""} onClick={() => chooseFolder("requests")} type="button">Requests</button>
          </div>
          <div className="conversation-list" aria-live="polite">
            {visibleConversations.length ? visibleConversations.map((conversation) => (
              <button
                aria-current={selectedId === conversation.id ? "true" : undefined}
                className={`conversation-row${selectedId === conversation.id ? " selected" : ""}${conversation.unread ? " unread" : ""}`}
                key={conversation.id}
                onClick={() => selectConversation(conversation)}
                type="button"
              >
                <Avatar initials={conversation.initials} />
                <span className="conversation-row-copy">
                  <span className="conversation-row-title"><strong>{conversation.name}</strong><time>{conversation.updatedAt}</time></span>
                  <span className="conversation-row-preview">{conversation.preview}</span>
                  <span className="conversation-row-flags">
                    {conversation.unread && <span className="unread-label"><span aria-hidden="true">Unread</span><span className="visually-hidden">Unread message</span></span>}
                    {conversation.muted && <span className="muted-label"><VolumeX size={12} aria-hidden="true" /> Muted</span>}
                    {folder === "requests" && <span className="request-label">Request</span>}
                  </span>
                </span>
                <ChevronRight className="conversation-chevron" size={16} aria-hidden="true" />
              </button>
            )) : (
              <div className="inbox-empty-list">
                <span className="inbox-empty-icon"><Mail size={18} aria-hidden="true" /></span>
                <strong>{query ? "No matching conversations" : folder === "messages" ? "Your inbox is quiet" : "No requests waiting"}</strong>
                <p>{query ? "Try another name or a shorter search." : folder === "messages" ? "New messages will appear here when someone reaches out." : "Message requests from people outside your conversations will show up here."}</p>
                {query && <button className="text-button" onClick={() => setQuery("")} type="button">Clear search</button>}
              </div>
            )}
          </div>
          <p className="inbox-local-note"><ShieldCheck size={14} aria-hidden="true" /> Local demo only. Messages are not delivered to anyone.</p>
        </section>

        <section className={`glass-card inbox-chat-pane${activeConversation ? " chat-open" : ""}`} aria-label="Conversation">
          {activeConversation ? (
            <ConversationView
              conversation={activeConversation}
              draft={draft}
              feedback={feedback}
              menuOpen={menuOpen}
              menuRef={menuRef}
              onAccept={acceptCurrentRequest}
              onBack={() => { setSelectedId(null); setMenuOpen(false); }}
              onDecline={declineCurrentRequest}
              onDraft={setDraft}
              onMenu={() => setMenuOpen((open) => !open)}
              onMute={toggleCurrentMute}
              onReport={reportCurrentConversation}
              onSend={sendCurrentMessage}
            />
          ) : (
            <div className="inbox-select-state">
              <span className="inbox-empty-icon"><MessageCircle size={20} aria-hidden="true" /></span>
              <h2>Choose a conversation</h2>
              <p>Messages stay between you and the people you choose to speak with.</p>
              <button className="primary-action" onClick={() => setComposeOpen(true)} type="button"><Plus size={16} aria-hidden="true" /> Start a message</button>
            </div>
          )}
        </section>
      </div>

      {feedback && !activeConversation && <p className="inbox-feedback" role="status">{feedback}</p>}

      {composeOpen && (
        <div className="inbox-modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setComposeOpen(false); }}>
          <section aria-labelledby="compose-title" aria-modal="true" className="glass-card inbox-compose-dialog" role="dialog">
            <div className="compose-dialog-heading">
              <div><span className="eyebrow">A new conversation</span><h2 id="compose-title">Compose</h2></div>
              <button aria-label="Close compose window" className="icon-action" onClick={() => { setComposeOpen(false); composeButtonRef.current?.focus(); }} type="button"><X size={18} /></button>
            </div>
            <label className="inbox-search compose-search">
              <Search size={16} aria-hidden="true" />
              <span className="visually-hidden">Find someone to message</span>
              <input autoFocus onChange={(event) => setComposeQuery(event.target.value)} placeholder="Find someone" ref={composeSearchRef} type="search" value={composeQuery} />
            </label>
            <p className="compose-hint">Choose a sample profile. Messages remain on this device.</p>
            <div className="compose-contacts">
              {contacts.length ? contacts.map((person) => (
                <button className="compose-contact" key={person.id} onClick={() => chooseContact(person)} type="button">
                  <Avatar initials={person.initials} />
                  <span><strong>{person.name}</strong><small>{person.topic} · {person.handle}</small></span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              )) : <p className="compose-no-results">No profiles found. Try a different search.</p>}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}

function ConversationView({
  conversation,
  draft,
  feedback,
  menuOpen,
  menuRef,
  onAccept,
  onBack,
  onDecline,
  onDraft,
  onMenu,
  onMute,
  onReport,
  onSend,
}: {
  conversation: InboxConversation;
  draft: string;
  feedback: string;
  menuOpen: boolean;
  menuRef: React.RefObject<HTMLDivElement | null>;
  onAccept: () => void;
  onBack: () => void;
  onDecline: () => void;
  onDraft: (value: string) => void;
  onMenu: () => void;
  onMute: () => void;
  onReport: () => void;
  onSend: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const isRequest = conversation.folder === "requests";

  return (
    <>
      <header className="conversation-header">
        <button aria-label="Back to inbox list" className="icon-action inbox-back" onClick={onBack} type="button"><ArrowLeft size={18} aria-hidden="true" /></button>
        <Avatar initials={conversation.initials} />
        <div className="conversation-contact"><strong>{conversation.name}</strong><span>{conversation.handle} · {conversation.topic}</span></div>
        <div className="conversation-menu-wrap" ref={menuRef}>
          <button aria-expanded={menuOpen} aria-haspopup="menu" aria-label="Conversation options" className="icon-action" onClick={onMenu} type="button"><MoreHorizontal size={19} aria-hidden="true" /></button>
          {menuOpen && (
            <div className="conversation-menu glass-panel" role="menu">
              <button onClick={onMute} role="menuitem" type="button"><VolumeX size={15} aria-hidden="true" />{conversation.muted ? "Unmute conversation" : "Mute conversation"}</button>
              <button onClick={onReport} role="menuitem" type="button"><Flag size={15} aria-hidden="true" />Report conversation</button>
            </div>
          )}
        </div>
      </header>
      <div className="conversation-message-area">
        <div className="contact-intro">
          <Avatar initials={conversation.initials} large />
          <strong>{conversation.name}</strong>
          <span>{conversation.handle} · {conversation.topic}</span>
          <small>Fictional profile for the Hush local preview</small>
        </div>
        {isRequest && (
          <section className="request-review">
            <div><span className="request-label">Message request</span><p>This person isn't in your messages yet. Accept to continue the conversation.</p></div>
            <div className="request-review-actions">
              <button className="primary-action" onClick={onAccept} type="button"><Check size={15} aria-hidden="true" /> Accept</button>
              <button className="quiet-action" onClick={onDecline} type="button">Decline</button>
            </div>
          </section>
        )}
        <div className="message-history" aria-live="polite">
          {conversation.messages.length ? conversation.messages.map((message) => (
            <div className={`message-line${message.sender === "you" ? " own-message" : ""}`} key={message.id}>
              {message.sender === "them" && <span className="message-avatar">{conversation.initials}</span>}
              <div className="message-stack">
                <p className="message-bubble">{message.text}</p>
                <time>{message.time}</time>
              </div>
            </div>
          )) : <p className="first-message-note">A quiet hello is a good place to start.</p>}
        </div>
      </div>
      {conversation.reported && <p className="conversation-feedback" role="status">Report noted locally. Nothing was sent to a service.</p>}
      {feedback && <p className="conversation-feedback" role="status">{feedback}</p>}
      {!isRequest && (
        <form className="message-composer" onSubmit={onSend}>
          <label className="visually-hidden" htmlFor="inbox-message-input">Write a message</label>
          <input autoComplete="off" id="inbox-message-input" maxLength={1000} onChange={(event) => onDraft(event.target.value)} placeholder="Write a message…" value={draft} />
          <button aria-label="Send message" className="send-message-button" disabled={!draft.trim()} type="submit"><Send size={17} aria-hidden="true" /></button>
        </form>
      )}
      <p className="conversation-local-note"><ShieldCheck size={13} aria-hidden="true" /> Local preview only · No messages are delivered</p>
    </>
  );
}

function Avatar({ initials, large = false }: { initials: string; large?: boolean }) {
  return <span aria-hidden="true" className={`inbox-avatar${large ? " large" : ""}`}>{initials}</span>;
}
