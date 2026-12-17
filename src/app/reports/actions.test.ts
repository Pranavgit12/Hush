import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock, getUserMock, rpcMock } = vi.hoisted(() => ({ createClientMock: vi.fn(), getUserMock: vi.fn(), rpcMock: vi.fn() }));
vi.mock("../../lib/supabase/server", () => ({ createSupabaseServerClient: createClientMock }));

import { fileContentReport } from "./actions";

describe("content report action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createClientMock.mockResolvedValue({ auth: { getUser: getUserMock }, rpc: rpcMock });
    getUserMock.mockResolvedValue({ data: { user: { id: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8" } }, error: null });
    rpcMock.mockResolvedValue({ data: "report-id", error: null });
  });

  it("rejects malformed target IDs without contacting Supabase", async () => {
    const result = await fileContentReport({ targetType: "post", targetId: "bad", reason: "spam", details: "" });
    expect(result.ok).toBe(false);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("submits a report using the authenticated target projection", async () => {
    const targetId = "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc9";
    const result = await fileContentReport({ targetType: "post", targetId, reason: "harassment", details: "  Repeated abuse  " });
    expect(result.ok).toBe(true);
    expect(rpcMock).toHaveBeenCalledWith("create_content_report", {
      p_target_type: "post", p_target_id: targetId, p_reason: "harassment", p_details: "Repeated abuse",
    });
  });
});
