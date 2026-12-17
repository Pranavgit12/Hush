"use server";

import { createSupabaseServerClient } from "../../lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TARGET_TYPES = ["post", "comment", "profile", "community", "room", "story"] as const;
const REASONS = ["spam", "harassment", "threats", "personal_information", "sexual_content", "hate", "misinformation", "other"] as const;

export type ReportTargetType = typeof TARGET_TYPES[number];
export type ReportReason = typeof REASONS[number];

export async function fileContentReport(input: {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details: string;
}): Promise<{ ok: boolean; message: string }> {
  if (!input || !TARGET_TYPES.includes(input.targetType) || typeof input.targetId !== "string" || !UUID.test(input.targetId)
      || !REASONS.includes(input.reason) || typeof input.details !== "string" || input.details.trim().length > 2000) {
    return { ok: false, message: "Check the report details and try again." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Reporting is not configured for this environment." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in again to report this content." };
  const { error } = await supabase.rpc("create_content_report", {
    p_target_type: input.targetType,
    p_target_id: input.targetId,
    p_reason: input.reason,
    p_details: input.details.trim(),
  });
  return error
    ? { ok: false, message: "We couldn't send the report. The content may no longer be available." }
    : { ok: true, message: "Thanks. The report has been sent for review." };
}
