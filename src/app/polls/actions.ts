"use server";

import { createSupabaseServerClient } from "../../lib/supabase/server";
import { groupPollRows, type PollResultRow, type PublicPoll } from "../../domain/polls";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function createCommunityPoll(input: {
  communityId: string; body: string; options: string[]; allowMultiple: boolean; closesAt: string | null;
}): Promise<{ ok: boolean; message: string }> {
  if (!input || typeof input.communityId !== "string" || !UUID.test(input.communityId)
      || typeof input.body !== "string" || !Array.isArray(input.options)
      || input.options.length < 2 || input.options.length > 10
      || input.options.some((option) => typeof option !== "string" || option.trim().length < 1 || option.trim().length > 180)
      || new Set(input.options.map((option) => option.trim().toLowerCase())).size !== input.options.length
      || typeof input.allowMultiple !== "boolean"
      || (input.closesAt !== null && (typeof input.closesAt !== "string" || !Number.isFinite(Date.parse(input.closesAt))
        || Date.parse(input.closesAt) <= Date.now() || Date.parse(input.closesAt) > Date.now() + 30 * 24 * 60 * 60 * 1000))) {
    return { ok: false, message: "Check the question, choices, and closing time." };
  }
  const body = input.body.trim();
  if (!body || body.length > 10000) return { ok: false, message: "Write a poll question up to 10,000 characters." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Polls are not configured for this environment yet." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in again to create a poll." };
  const closesAt = input.closesAt ? new Date(input.closesAt).toISOString() : null;
  const { error } = await supabase.rpc("create_community_poll", {
    p_community_id: input.communityId,
    p_body: body,
    p_options: input.options.map((option) => option.trim()),
    p_allow_multiple: input.allowMultiple,
    p_closes_at: closesAt,
  });
  return error
    ? { ok: false, message: "We couldn't create the poll. Join the community and try again." }
    : { ok: true, message: "Your poll is live in this community." };
}

export async function loadPollResults(postId: string): Promise<{ poll: PublicPoll | null; error?: string }> {
  if (typeof postId !== "string" || !UUID.test(postId)) return { poll: null, error: "That poll is unavailable." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { poll: null, error: "Polls are not configured for this environment." };
  const { data, error } = await supabase.rpc("get_poll_results", { p_post_ids: [postId] });
  if (error || !data) return { poll: null, error: "We couldn't load this poll." };
  return { poll: groupPollRows(data as PollResultRow[]).get(postId) ?? null };
}

export async function castPollVote(input: { postId: string; optionIds: string[] }): Promise<{ ok: boolean; poll?: PublicPoll; message?: string }> {
  if (!input || typeof input.postId !== "string" || !UUID.test(input.postId)
      || !Array.isArray(input.optionIds) || input.optionIds.length < 1 || input.optionIds.length > 10
      || input.optionIds.some((id) => typeof id !== "string" || !UUID.test(id))
      || new Set(input.optionIds).size !== input.optionIds.length) {
    return { ok: false, message: "Choose valid poll options." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Polls are not configured for this environment." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in to vote in this poll." };
  const { error } = await supabase.rpc("cast_poll_vote", { p_post_id: input.postId, p_option_ids: input.optionIds });
  if (error) return { ok: false, message: "We couldn't record your vote. The poll may be closed or already recorded." };
  const updated = await loadPollResults(input.postId);
  return updated.poll ? { ok: true, poll: updated.poll } : { ok: true, message: "Your vote was recorded." };
}
