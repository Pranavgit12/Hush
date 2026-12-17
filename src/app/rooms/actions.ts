"use server";

import { createSupabaseServerClient } from "../../lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ROOM_TYPES = ["roommate", "available_room", "looking_for_room"] as const;
const CONTACT_PREFERENCES = ["platform", "email", "phone"] as const;
const REPORT_REASONS = ["spam", "harassment", "threats", "personal_information", "sexual_content", "hate", "misinformation", "other"] as const;

export type RoomFilters = { roomType: string | null; search: string; budgetMax: number | null };
export type RoomCursor = { createdAt: string; id: string };
export type RoomListing = {
  id: string;
  title: string;
  description: string;
  location: string;
  budget_min: number | null;
  budget_max: number | null;
  room_type: string;
  contact_preference: string;
  college_name: string | null;
  author_label: string;
  is_mine: boolean;
  created_at: string;
};

function validFilters(filters: RoomFilters) {
  return Boolean(filters)
    && (filters.roomType === null || (ROOM_TYPES as readonly string[]).includes(filters.roomType))
    && typeof filters.search === "string" && filters.search.trim().length <= 80
    && (filters.budgetMax === null || (Number.isInteger(filters.budgetMax) && filters.budgetMax >= 0 && filters.budgetMax <= 2147483647));
}

export async function loadRoomListings(filters: RoomFilters, cursor?: RoomCursor): Promise<{ listings: RoomListing[]; error?: string }> {
  if (!validFilters(filters)) return { listings: [], error: "Choose valid room search filters." };
  if (cursor && (!UUID.test(cursor.id) || Number.isNaN(Date.parse(cursor.createdAt)))) return { listings: [], error: "That room search position is no longer valid." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { listings: [], error: "Connect Hush to Supabase to browse room listings." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { listings: [], error: "Sign in to browse room listings." };
  const { data, error } = await supabase.rpc("get_room_listings", {
    p_room_type: filters.roomType,
    p_search: filters.search.trim(),
    p_budget_max: filters.budgetMax,
    p_before_created_at: cursor?.createdAt ?? null,
    p_before_id: cursor?.id ?? null,
    p_limit: 20,
  });
  if (error || !data) return { listings: [], error: "We couldn't load room listings. Please try again." };
  return { listings: data as RoomListing[] };
}

export async function createRoomListing(input: {
  title: string;
  description: string;
  location: string;
  collegeId: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  roomType: string;
  contactPreference: string;
}): Promise<{ ok: boolean; message: string }> {
  if (!input || typeof input.title !== "string" || typeof input.description !== "string" || typeof input.location !== "string"
      || (input.collegeId !== null && (typeof input.collegeId !== "string" || !UUID.test(input.collegeId)))
      || !ROOM_TYPES.includes(input.roomType as typeof ROOM_TYPES[number])
      || !CONTACT_PREFERENCES.includes(input.contactPreference as typeof CONTACT_PREFERENCES[number])) {
    return { ok: false, message: "Check the listing details and try again." };
  }
  const title = input.title.trim();
  const location = input.location.trim();
  const description = input.description.trim();
  if (title.length < 5 || title.length > 120 || location.length < 2 || location.length > 180 || description.length > 3000) {
    return { ok: false, message: "Check the title, location, or description length." };
  }
  for (const budget of [input.budgetMin, input.budgetMax]) {
    if (budget !== null && (!Number.isInteger(budget) || budget < 0 || budget > 2147483647)) return { ok: false, message: "Enter a valid non-negative monthly budget." };
  }
  if (input.budgetMin !== null && input.budgetMax !== null && input.budgetMin > input.budgetMax) {
    return { ok: false, message: "The minimum budget must not exceed the maximum." };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Room listings are not configured for this environment yet." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in again to post a room listing." };
  const { error } = await supabase.from("rooms").insert({
    author_id: user.id,
    college_id: input.collegeId,
    title,
    description,
    location,
    budget_min: input.budgetMin,
    budget_max: input.budgetMax,
    room_type: input.roomType,
    contact_preference: input.contactPreference,
  });
  if (error) return { ok: false, message: "We couldn't publish that listing. Check the college and budget details." };
  return { ok: true, message: "Your room listing is live." };
}

export async function closeRoomListing(roomId: string): Promise<{ ok: boolean; message?: string }> {
  if (typeof roomId !== "string" || !UUID.test(roomId)) return { ok: false, message: "That listing could not be updated." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Room listings are not configured for this environment yet." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in again to update this listing." };
  const { data, error } = await supabase.rpc("close_room_listing", { p_room_id: roomId });
  if (error || data !== true) return { ok: false, message: "We couldn't close that listing. Only its owner can close it." };
  return { ok: true };
}

export async function reportRoomListing(input: { roomId: string; reason: string; details: string }): Promise<{ ok: boolean; message: string }> {
  if (!input || typeof input.roomId !== "string" || !UUID.test(input.roomId)
      || !(REPORT_REASONS as readonly string[]).includes(input.reason) || typeof input.details !== "string" || input.details.trim().length > 2000) {
    return { ok: false, message: "Check the report details and try again." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Reporting is not configured for this environment yet." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in again to report this listing." };
  const { data, error } = await supabase.rpc("report_room_listing", {
    p_room_id: input.roomId,
    p_reason: input.reason,
    p_details: input.details.trim(),
  });
  if (error || data !== true) return { ok: false, message: "We couldn't send this report. Please try again." };
  return { ok: true, message: "Thanks. The report has been sent for review." };
}
