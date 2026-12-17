import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { LegacyAppClient } from "./legacy-app";
import { SignOutButton } from "./sign-out-button";

export default async function CatchAllPage({ params }: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await params;
  if (path[0] === "app") {
    const supabase = await createSupabaseServerClient();
    if (!supabase) redirect("/auth?mode=login&error=configuration");
    const { data, error } = await supabase.auth.getClaims();
    if (error || !data?.claims) redirect("/auth?mode=login");
  }
  if (path[0] === "app") return <><SignOutButton /><LegacyAppClient /></>;
  return <LegacyAppClient />;
}

