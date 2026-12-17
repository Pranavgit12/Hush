"use client";

import { createClient } from "@supabase/supabase-js";
import type { MediaUploadIntent } from "./types";

export async function uploadMediaFile(intent: MediaUploadIntent, file: File): Promise<{ ok: boolean; message?: string }> {
  if (intent.provider !== "supabase") return { ok: false, message: "This media storage provider is not enabled in this build." };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { ok: false, message: "Media uploads are not configured for this environment." };

  // This client has no persisted Auth session; the signed upload token grants access to one path only.
  const storageClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await storageClient.storage.from(intent.bucket).uploadToSignedUrl(
    intent.objectKey,
    intent.token,
    file,
    { contentType: file.type, cacheControl: "3600" },
  );
  if (error) return { ok: false, message: "Upload failed. Check the file and try again." };
  return { ok: true };
}
