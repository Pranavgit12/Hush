import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { AdminDashboard } from "./dashboard";
import type { AdminReport } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <main className="admin-page"><p>Connect Hush to Supabase to open moderation.</p></main>;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?mode=login&returnTo=%2Fadmin");
  const { data: isStaff, error: roleError } = await supabase.rpc("is_platform_staff");
  if (roleError || isStaff !== true) redirect("/feed");
  const [{ data: reports }, { data: stats }] = await Promise.all([
    supabase.rpc("get_moderation_queue", { p_status: "open", p_limit: 100 }),
    supabase.rpc("get_admin_stats"),
  ]);
  return <main className="admin-page">
    <header className="live-feed-header"><Link href="/feed">hush · moderation</Link><nav><Link href="/feed">Back to feed</Link></nav></header>
    <AdminDashboard initialReports={(reports ?? []) as AdminReport[]} initialStats={(stats ?? {}) as Record<string, number>} initialError={reports ? undefined : "The moderation queue is temporarily unavailable."} />
  </main>;
}
