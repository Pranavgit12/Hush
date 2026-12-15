import { useContext } from "react";
import { InboxContext } from "../contexts/inbox-context";

export function useInbox() {
  const context = useContext(InboxContext);
  if (!context) throw new Error("useInbox must be used inside InboxProvider.");
  return context;
}
