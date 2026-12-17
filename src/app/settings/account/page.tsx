import { redirect } from "next/navigation";
import { AccountDeleteForm } from "../account-delete-form";
import { createSupabaseServerClient } from "../../../lib/supabase/server";

export default async function AccountSettingsPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/auth?mode=login");
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/auth?mode=login");
  return <main className="settings-page"><a href="/app">← Back to Hush</a><h1>Account settings</h1><section aria-labelledby="delete-account-heading">
    <h2 id="delete-account-heading">Delete your account</h2>
    <p>This permanently removes your profile and posts. Media files are queued for deletion after upload links expire.</p>
    <AccountDeleteForm />
  </section></main>;
}
