import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock, rpcMock, removeMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(), rpcMock: vi.fn(), removeMock: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: createClientMock }));

import { POST } from "./route";

describe("expired story maintenance route", () => {
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const originalCronSecret = process.env.CRON_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "server-secret";
    process.env.CRON_SECRET = "cron-secret";
    createClientMock.mockReturnValue({
      rpc: rpcMock,
      storage: { from: vi.fn(() => ({ remove: removeMock })) },
    });
    rpcMock.mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({ data: [{ media_id: "expired-id", bucket: "hush-media", object_key: "story/expired.mp4" }], error: null })
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({ data: 1, error: null });
    removeMock.mockImplementation(async () => {
      expect(rpcMock).toHaveBeenCalledTimes(3);
      return { error: null };
    });
  });

  afterEach(() => {
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    if (originalServiceKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = originalServiceKey;
    if (originalCronSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalCronSecret;
  });

  it("rejects requests without the server cron secret", async () => {
    const response = await POST(new Request("https://hush.example/api/maintenance/expired-stories", { method: "POST" }));
    expect(response.status).toBe(401);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("removes private storage files before purging expired metadata", async () => {
    const response = await POST(new Request("https://hush.example/api/maintenance/expired-stories", {
      method: "POST", headers: { authorization: "Bearer cron-secret" },
    }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ removed: 1, deletionBatchesProcessed: 0 });
    expect(removeMock).toHaveBeenCalledWith(["story/expired.mp4"]);
    expect(rpcMock).toHaveBeenNthCalledWith(4, "purge_expired_story_media", { p_media_ids: ["expired-id"] });
  });
});
