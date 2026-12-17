"use client";

import { useActionState } from "react";
import { deleteAccountAction, type DeleteAccountState } from "./account-actions";

export function AccountDeleteForm() {
  const [state, action, pending] = useActionState<DeleteAccountState, FormData>(deleteAccountAction, {});
  return <form action={action} className="account-delete-form">
    <label>Type DELETE to confirm<input name="confirmation" autoComplete="off" required /></label>
    <label>Your password<input name="password" type="password" autoComplete="current-password" required /></label>
    {state.error && <p role="alert">{state.error}</p>}
    <button type="submit" disabled={pending}>{pending ? "Deleting…" : "Permanently delete account"}</button>
  </form>;
}
