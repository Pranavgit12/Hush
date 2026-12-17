"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  resetPasswordAction,
  signInAction,
  signUpAction,
  updatePasswordAction,
  type AuthActionState,
} from "./actions";

type AuthMode = "signup" | "login" | "reset" | "update-password";
const initialState: AuthActionState = {};

export function AuthForm({ mode, callbackError, returnTo }: { mode: AuthMode; callbackError?: string; returnTo: string }) {
  const action = mode === "signup" ? signUpAction
    : mode === "login" ? signInAction
      : mode === "reset" ? resetPasswordAction
        : updatePasswordAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const isSignup = mode === "signup";
  const isReset = mode === "reset";
  const isUpdate = mode === "update-password";

  return (
    <main className="hush-auth">
      <section className="hush-story" aria-label="About Hush">
        <Link className="next-auth-brand" href="/">Hush</Link>
        <div className="story-copy">
          <span className="story-eyebrow"><span aria-hidden="true" /> YOUR CAMPUS, YOUR VOICE.</span>
          <h1>Your campus.<br />Your voice.</h1>
          <p>A student space built around your privacy.</p>
        </div>
        <span className="story-caption">A little more honest. A little more you.</span>
      </section>
      <section className="hush-auth-panel" aria-label="Hush account">
        <div className="auth-card auth-card--signup next-auth-card">
          <span className="auth-eyebrow">{isSignup ? "Join Hush" : isReset ? "Account recovery" : isUpdate ? "Choose a new password" : "Welcome back"}</span>
          <h2>{isSignup ? "Create your Hush account" : isReset ? "Reset your password" : isUpdate ? "Set a new password" : "Sign in to Hush"}</h2>
          <p className="next-auth-intro">
            {isSignup ? "Use your personal email. College details are optional." : isReset ? "We’ll send a recovery link if an account matches." : isUpdate ? "Your new password must be at least 12 characters." : "Pick up where your campus conversations left off."}
          </p>
          <form action={formAction} className="signup-form next-auth-form">
            <input name="returnTo" type="hidden" value={returnTo} />
            {isSignup && <>
              <div className="auth-field">
                <label htmlFor="auth-full-name">Full name</label>
                <input id="auth-full-name" autoComplete="name" maxLength={80} name="fullName" required />
              </div>
              <div className="auth-field">
                <label htmlFor="auth-username">Username</label>
                <input id="auth-username" autoComplete="username" maxLength={24} minLength={3} name="username" pattern="[A-Za-z0-9_]{3,24}" required />
              </div>
            </>}
            {!isUpdate && <div className="auth-field">
              <label htmlFor="auth-email">Personal email</label>
              <input id="auth-email" autoComplete="email" name="email" required type="email" />
            </div>}
            {mode !== "reset" && <div className="auth-field">
              <label htmlFor="auth-password">{isUpdate ? "New password" : "Password"}</label>
              <input id="auth-password" autoComplete={isSignup || isUpdate ? "new-password" : "current-password"} minLength={12} maxLength={128} name="password" required type="password" />
            </div>}
            {(state.error || callbackError) && <p className="auth-error" role="alert">{state.error ?? callbackError}</p>}
            {state.message && <p className="next-auth-success" role="status">{state.message}</p>}
            <button className="auth-primary" disabled={pending} type="submit">
              {pending ? "Please wait…" : isSignup ? "Create account" : isReset ? "Send reset link" : isUpdate ? "Save new password" : "Sign in"}
            </button>
          </form>
          <nav className="next-auth-links" aria-label="Account actions">
            {mode === "signup" ? <Link href={`/auth?mode=login&returnTo=${encodeURIComponent(returnTo)}`}>Already have an account? Sign in</Link>
              : mode === "login" ? <><Link href={`/auth?mode=signup&returnTo=${encodeURIComponent(returnTo)}`}>Create account</Link><Link href="/auth?mode=reset">Forgot password?</Link></>
                : <Link href="/auth?mode=login">Back to sign in</Link>}
          </nav>
          <Link className="next-auth-home" href="/">Back to Hush</Link>
        </div>
      </section>
    </main>
  );
}

