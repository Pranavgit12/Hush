"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../lib/supabase/server";

export type AuthActionState = { error?: string; message?: string };
const genericAuthError = "We couldn't verify those details. Check them and try again.";

function value(formData: FormData, key: string) {
  const item = formData.get(key);
  return typeof item === "string" ? item.trim() : "";
}

function safeReturnTo(formData: FormData) {
  const candidate = value(formData, "returnTo");
  if (!candidate.startsWith("/") || candidate.startsWith("//") || candidate.includes("\\")) return "/app";
  try {
    const url = new URL(candidate, "https://hush.invalid");
    return url.origin === "https://hush.invalid" ? `${url.pathname}${url.search}${url.hash}` : "/app";
  } catch {
    return "/app";
  }
}

function siteUrl() {
  const raw = process.env.NEXT_PUBLIC_SITE_URL;
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.hostname !== "localhost") return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

export async function signUpAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const fullName = value(formData, "fullName");
  const username = value(formData, "username").toLowerCase();
  const email = value(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (fullName.length < 2 || fullName.length > 80) return { error: "Enter a name between 2 and 80 characters." };
  if (!/^[a-z0-9_]{3,24}$/.test(username)) return { error: "Choose a username with 3–24 letters, numbers, or underscores." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: "Enter a valid email address." };
  if (password.length < 12 || password.length > 128) return { error: "Use a password between 12 and 128 characters." };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Hush authentication is not configured for this environment yet." };

  const base = siteUrl();
  const callback = base ? new URL("/auth/callback", base) : undefined;
  callback?.searchParams.set("next", safeReturnTo(formData));
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, username },
      ...(callback ? { emailRedirectTo: callback.toString() } : {}),
    },
  });
  if (error) return { error: "We couldn't create this account. Check your details and try again." };
  if (data.session) redirect(safeReturnTo(formData));
  return { message: "Check your email for a verification link to finish creating your account." };
}

export async function signInAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = value(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Hush authentication is not configured for this environment yet." };
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: genericAuthError };
  redirect(safeReturnTo(formData));
}

export async function resetPasswordAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = value(formData, "email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: "Enter a valid email address." };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Hush authentication is not configured for this environment yet." };
  const base = siteUrl();
  const redirectTo = base ? new URL("/auth/callback?next=%2Fauth%3Fmode%3Dupdate-password", base).toString() : undefined;
  await supabase.auth.resetPasswordForEmail(email, redirectTo ? { redirectTo } : undefined);
  return { message: "If an account uses that email, a password reset link is on its way." };
}

export async function updatePasswordAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 12 || password.length > 128) return { error: "Use a password between 12 and 128 characters." };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Hush authentication is not configured for this environment yet." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "Your reset session expired. Request a new reset link and try again." };
  redirect("/app");
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/auth?mode=login");
}

