import { createSupabaseServerClient } from "../../lib/supabase/server";
import { RoomListingsClient } from "./room-listings-client";
import type { RoomFilters, RoomListing } from "./actions";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 20;
const ROOM_TYPES = new Set(["roommate", "available_room", "looking_for_room"]);

export default async function RoomsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const queryValue = (key: string) => typeof params[key] === "string" ? params[key] as string : "";
  const rawType = queryValue("roomType");
  const rawBudget = queryValue("budgetMax");
  const parsedBudget = /^\d+$/.test(rawBudget) ? Number(rawBudget) : null;
  const filters: RoomFilters = {
    roomType: ROOM_TYPES.has(rawType) ? rawType : null,
    search: queryValue("search").trim().slice(0, 80),
    budgetMax: parsedBudget !== null && parsedBudget <= 2147483647 ? parsedBudget : null,
  };

  const supabase = await createSupabaseServerClient();
  let listings: RoomListing[] = [];
  let colleges: { id: string; name: string }[] = [];
  let signedIn = false;
  let error: string | undefined;
  if (!supabase) {
    error = "Connect Hush to Supabase to browse room listings.";
  } else {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    signedIn = Boolean(user);
    if (authError) error = "We couldn't check your Hush session. Sign in again to continue.";
    if (user) {
      const [{ data, error: loadError }, { data: collegeData }] = await Promise.all([
        supabase.rpc("get_room_listings", {
          p_room_type: filters.roomType,
          p_search: filters.search,
          p_budget_max: filters.budgetMax,
          p_before_created_at: null,
          p_before_id: null,
          p_limit: PAGE_SIZE,
        }),
        supabase.from("colleges").select("id,name").eq("is_active", true).order("name").limit(300),
      ]);
      listings = loadError || !data ? [] : data as RoomListing[];
      colleges = collegeData ?? [];
      if (loadError) error = "Room listings are temporarily unavailable.";
    }
  }

  return <RoomListingsClient
    initialListings={listings}
    initialHasMore={!error && listings.length === PAGE_SIZE}
    initialError={error}
    filters={filters}
    colleges={colleges}
    signedIn={signedIn}
  />;
}
