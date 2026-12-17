import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock, getUserMock, rpcMock } = vi.hoisted(() => ({ createClientMock: vi.fn(), getUserMock: vi.fn(), rpcMock: vi.fn() }));
vi.mock("../../lib/supabase/server", () => ({ createSupabaseServerClient: createClientMock }));

import { loadAdminReports, resolveAdminReport } from "./actions";

const reportId = "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc9";

describe("staff moderation actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createClientMock.mockResolvedValue({ auth: { getUser: getUserMock }, rpc: rpcMock });
    getUserMock.mockResolvedValue({ data: { user: { id: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8" } }, error: null });
    rpcMock.mockResolvedValue({ data: true, error: null });
  });

  it("denies report reads unless the verified user has a staff claim", async () => {
    rpcMock.mockResolvedValueOnce({ data: false, error: null });
    const result = await loadAdminReports("open");
    expect(result.reports).toEqual([]);
    expect(result.error).toBe("Staff access is required.");
    expect(rpcMock).toHaveBeenCalledTimes(1);
  });

  it("rechecks the staff claim before recording a moderation decision", async () => {
    const result = await resolveAdminReport({ reportId, resolution: "remove", reason: "Confirmed harassment" });
    expect(result.ok).toBe(true);
    expect(rpcMock).toHaveBeenNthCalledWith(1, "is_platform_staff");
    expect(rpcMock).toHaveBeenNthCalledWith(2, "resolve_content_report", {
      p_report_id: reportId, p_resolution: "remove", p_reason: "Confirmed harassment",
    });
  });

  it("rejects a missing decision reason before a backend call", async () => {
    const result = await resolveAdminReport({ reportId, resolution: "dismiss", reason: "  " });
    expect(result.ok).toBe(false);
    expect(createClientMock).not.toHaveBeenCalled();
  });
});
