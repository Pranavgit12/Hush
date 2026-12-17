"use client";

import { signOutAction } from "../auth/actions";

export function SignOutButton() {
  return (
    <form action={signOutAction} className="next-signout">
      <button type="submit">Sign out</button>
    </form>
  );
}

