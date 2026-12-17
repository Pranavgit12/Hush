import { beforeEach, describe, expect, it, vi } from "vitest";

const { clientFactory, authUser, rpc, from } = vi.hoisted(() => ({
  clientFactory: vi.fn(),
  authUser: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
}));

vi.mock("../../lib/supabase/server", () => ({ createSupabaseServerClient: clientFactory }));

import { closeRoomListing, createRoomListing, loadRoomListings, reportRoomListing } from "./actions";

const userId = "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8";
const roomId = "a8c7df30-ef4b-4f93-865e-9bf3bed36474";

describe("room listing actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clientFactory.mockResolvedValue({ auth: { getUser: authUser }, rpc, from });
    authUser.mockResolvedValue({ data: { user: { id: userId } }, error: null });
    rpc.mockResolvedValue({ data: [], error: null });
    from.mockImplementation(() => ({ insert: vi.fn().mockResolvedValue({ error: null }) }));
  });

  it("rejects invalid listing fields before connecting to Supabase", async () => {
    const result = await createRoomListing({
      title: "Room near campus",
      description: "",
      location: "North campus",
      collegeId: null,
      budgetMin: 5000,
      budgetMax: 1000,
      roomType: "roommate",
      contactPreference: "platform",
    });
    expect(result.ok).toBe(false);
    expect(clientFactory).not.toHaveBeenCalled();
  });

  it("derives the room author from the verified session", async () => {
    const result = await createRoomListing({
      title: "Room near north gate",
      description: "Quiet place, shared kitchen.",
      location: "North campus",
      collegeId: null,
      budgetMin: 4000,
      budgetMax: 7000,
      roomType: "available_room",
      contactPreference: "email",
    });
    expect(result.ok).toBe(true);
    expect(from).toHaveBeenCalledWith("rooms");
    expect(from.mock.results.at(-1)?.value.insert).toHaveBeenCalledWith(expect.objectContaining({
      author_id: userId,
      title: "Room near north gate",
      budget_min: 4000,
      budget_max: 7000,
    }));
  });

  it("uses bounded filter values through the safe room projection", async () => {
    const result = await loadRoomListings({ roomType: "roommate", search: "  north  ", budgetMax: 9000 });
    expect(result.listings).toEqual([]);
    expect(rpc).toHaveBeenCalledWith("get_room_listings", {
      p_room_type: "roommate",
      p_search: "north",
      p_budget_max: 9000,
      p_before_created_at: null,
      p_before_id: null,
      p_limit: 20,
    });
  });

  it("rejects an invalid cursor before reading room data", async () => {
    const result = await loadRoomListings({ roomType: null, search: "", budgetMax: null }, { createdAt: "bad", id: roomId });
    expect(result.error).toBeDefined();
    expect(clientFactory).not.toHaveBeenCalled();
  });

  it("closes a listing only when the database confirms ownership", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    const result = await closeRoomListing(roomId);
    expect(result.ok).toBe(false);
    expect(rpc).toHaveBeenCalledWith("close_room_listing", { p_room_id: roomId });
  });

  it("creates a room report with the current reporter identity", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    const result = await reportRoomListing({ roomId, reason: "spam", details: "Looks suspicious" });
    expect(result.ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith("report_room_listing", {
      p_room_id: roomId,
      p_reason: "spam",
      p_details: "Looks suspicious",
    });
  });
});
