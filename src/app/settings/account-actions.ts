"use server";

import { createClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../lib/supabase/server";

export type DeleteAccountState = { error?: string };

export async function deleteAccountAction(_state: DeleteAccountState, formData: FormData): Promise<DeleteAccountState> {
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "").trim();
  if (confirmation !== "DELETE" || password.length < 1 || password.length > 128) {
    return { error: "Type DELETE and enter your password to continue." };
  }
  const sessionClient = await createSupabaseServerClient();
  if (!sessionClient) return { error: "Account settings are not configured." };
  const { data: { user }, error: userError } = await sessionClient.auth.getUser();
  if (userError || !user?.email) return { error: "Sign in again before deleting your account." };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || !serviceKey) return { error: "Account deletion is not configured on this server." };
  const verifier = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { error: verifyError } = await verifier.auth.signInWithPassword({ email: user.email, password });
  if (verifyError) return { error: "The password could not be verified." };

  const { data: batchId, error: prepareError } = await sessionClient.rpc("prepare_account_deletion");
  if (prepareError || typeof batchId !== "string") return { error: "We couldn't safely prepare your account for deletion." };
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { error: deletionError } = await admin.auth.admin.deleteUser(user.id);
  if (deletionError) {
    await admin.rpc("cancel_account_deletion_cleanup", { p_batch_id: batchId });
    return { error: "We couldn't delete your account. Try again later." };
  }
  const { error: activationError } = await admin.rpc("activate_account_deletion_cleanup", { p_batch_id: batchId });
  await sessionClient.auth.signOut();
  if (activationError) redirect("/account-deletion-pending");
  redirect("/account-deleted");
}
