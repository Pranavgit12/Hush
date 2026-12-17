import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock, getUserMock, insertMock, rpcMock, createUploadTokenMock, removeMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
  getUserMock: vi.fn(),
  insertMock: vi.fn(),
  rpcMock: vi.fn(),
  createUploadTokenMock: vi.fn(),
  removeMock: vi.fn(),
}));

vi.mock("../../lib/supabase/server", () => ({ createSupabaseServerClient: createClientMock }));
vi.mock("../../lib/media/server-storage", () => ({
  createSupabaseMediaStorage: vi.fn(() => ({ createUploadToken: createUploadTokenMock, remove: removeMock })),
}));

import { deleteOwnedMedia, finalizeMediaUpload, prepareMediaUpload } from "./actions";

describe("media upload actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createClientMock.mockResolvedValue({
      auth: { getUser: getUserMock }, rpc: rpcMock,
      from: vi.fn(() => ({ insert: insertMock })),
    });
    getUserMock.mockResolvedValue({ data: { user: { id: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8" } }, error: null });
    insertMock.mockResolvedValue({ error: null });
    rpcMock.mockResolvedValue({ data: null, error: null });
    createUploadTokenMock.mockResolvedValue({ token: "temporary-upload-token", error: null });
    removeMock.mockResolvedValue({ error: null });
  });

  it("rejects invalid MIME types before opening an authenticated client", async () => {
    const result = await prepareMediaUpload({ mediaKind: "image", mimeType: "image/svg+xml", byteSize: 1000 });
    expect(result.intent).toBeUndefined();
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("creates a constrained server-owned upload intent and returns a temporary token", async () => {
    const result = await prepareMediaUpload({ mediaKind: "image", mimeType: "image/jpeg", byteSize: 1200 });
    expect(result.intent?.provider).toBe("supabase");
    expect(result.intent?.objectKey).toMatch(/^image\/[0-9a-f-]+\.jpg$/i);
    expect(result.intent?.token).toBe("temporary-upload-token");
    expect(insertMock).toHaveBeenCalledWith(expect.objectContaining({
      owner_id: "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8",
      bucket: "hush-media", media_kind: "image", mime_type: "image/jpeg", byte_size: 1200,
    }));
  });

  it("finalizes only a well-formed media ID through the database verifier", async () => {
    const mediaId = "4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8";
    rpcMock.mockResolvedValue({ data: mediaId, error: null });
    expect(await finalizeMediaUpload(mediaId)).toEqual({ ok: true, mediaId });
    expect(rpcMock).toHaveBeenCalledWith("finalize_media_upload", { p_media_id: mediaId });
    expect(await finalizeMediaUpload("not-a-uuid")).toMatchObject({ ok: false });
  });

  it("does not delete media already attached to a post", async () => {
    const from = vi.fn(() => ({
      select: vi.fn(() => ({ eq: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle: vi.fn().mockResolvedValue({
        data: { bucket: "hush-media", object_key: "image/private.jpg", post_id: "post-id" }, error: null,
      }) })) })) })),
    }));
    createClientMock.mockResolvedValueOnce({ auth: { getUser: getUserMock }, from, rpc: rpcMock });
    const result = await deleteOwnedMedia("4b1d67a2-2f6f-4bc3-a16d-09f6c0312cc8");
    expect(result.ok).toBe(false);
    expect(removeMock).not.toHaveBeenCalled();
  });
});
