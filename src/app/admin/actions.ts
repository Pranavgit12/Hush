"use server";

import { createSupabaseServerClient } from "../../lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export type ReportStatusFilter = "open" | "reviewing" | "actioned" | "dismissed" | "all";
export type AdminReport = {
  report_id: string; target_type: string; target_id: string; reason: string; details: string; status: string;
  created_at: string; reporter_id: string; reporter_label: string; target_author_id: string | null;
  target_author_label: string; target_summary: string;
};

async function staffClient() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  const { data: isStaff, error: roleError } = await supabase.rpc("is_platform_staff");
  return roleError || isStaff !== true ? null : supabase;
}

export async function loadAdminReports(status: ReportStatusFilter): Promise<{ reports: AdminReport[]; error?: string }> {
  if (!(["open", "reviewing", "actioned", "dismissed", "all"] as string[]).includes(status)) return { reports: [], error: "Choose a valid report status." };
  const supabase = await staffClient();
  if (!supabase) return { reports: [], error: "Staff access is required." };
  const { data, error } = await supabase.rpc("get_moderation_queue", { p_status: status, p_limit: 100 });
  if (error || !data) return { reports: [], error: "We couldn't load moderation reports." };
  return { reports: data as AdminReport[] };
}

export async function resolveAdminReport(input: { reportId: string; resolution: "dismiss" | "remove"; reason: string }): Promise<{ ok: boolean; message: string }> {
  if (!input || typeof input.reportId !== "string" || !UUID.test(input.reportId)
      || (input.resolution !== "dismiss" && input.resolution !== "remove")
      || typeof input.reason !== "string" || input.reason.trim().length < 3 || input.reason.trim().length > 2000) {
    return { ok: false, message: "Add a reason of 3–2,000 characters." };
  }
  const supabase = await staffClient();
  if (!supabase) return { ok: false, message: "Staff access is required." };
  const { error } = await supabase.rpc("resolve_content_report", {
    p_report_id: input.reportId, p_resolution: input.resolution, p_reason: input.reason.trim(),
  });
  return error ? { ok: false, message: "That report could not be resolved." } : { ok: true, message: "Moderation action recorded." };
}

export async function reviewAdminReport(input: { reportId: string; reason: string }): Promise<{ ok: boolean; message: string }> {
  if (!input || typeof input.reportId !== "string" || !UUID.test(input.reportId)
      || typeof input.reason !== "string" || input.reason.trim().length < 3 || input.reason.trim().length > 2000) {
    return { ok: false, message: "Add a review note of 3–2,000 characters." };
  }
  const supabase = await staffClient();
  if (!supabase) return { ok: false, message: "Staff access is required." };
  const { error } = await supabase.rpc("start_content_report_review", { p_report_id: input.reportId, p_reason: input.reason.trim() });
  return error ? { ok: false, message: "That report could not be moved into review." } : { ok: true, message: "Report moved to review." };
}
