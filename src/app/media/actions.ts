"use server";

import { randomUUID } from "node:crypto";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { createSupabaseMediaStorage } from "../../lib/media/server-storage";
import { IMAGE_MIME_TYPES, MEDIA_SIZE_LIMITS, VIDEO_MIME_TYPES, mediaExtension, type MediaKind, type MediaUploadIntent, type SupportedMediaType } from "../../lib/media/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MEDIA_KINDS: MediaKind[] = ["avatar", "image", "video", "story"];
const MIME_TYPES: SupportedMediaType[] = [...IMAGE_MIME_TYPES, ...VIDEO_MIME_TYPES];

function mediaTypeAllowed(kind: MediaKind, mimeType: SupportedMediaType) {
  if (kind === "avatar" || kind === "image") return IMAGE_MIME_TYPES.includes(mimeType);
  if (kind === "video") return VIDEO_MIME_TYPES.includes(mimeType);
  return MIME_TYPES.includes(mimeType);
}

export async function prepareMediaUpload(input: { mediaKind: MediaKind; mimeType: string; byteSize: number }): Promise<{ intent?: MediaUploadIntent; error?: string }> {
  if (!input || !MEDIA_KINDS.includes(input.mediaKind) || !MIME_TYPES.includes(input.mimeType as SupportedMediaType)
      || !Number.isSafeInteger(input.byteSize) || input.byteSize < 1
      || input.byteSize > MEDIA_SIZE_LIMITS[input.mediaKind]
      || !mediaTypeAllowed(input.mediaKind, input.mimeType as SupportedMediaType)) {
    return { error: "This file type or size is not supported." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Media uploads are not configured for this environment." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Sign in again to upload media." };

  const mediaId = randomUUID();
  const mimeType = input.mimeType as SupportedMediaType;
  const objectKey = `${input.mediaKind}/${mediaId}.${mediaExtension(mimeType)}`;
  const { error: intentError } = await supabase.from("media_upload_intents").insert({
    media_id: mediaId,
    owner_id: user.id,
    bucket: "hush-media",
    object_key: objectKey,
    media_kind: input.mediaKind,
    mime_type: mimeType,
    byte_size: input.byteSize,
  });
  if (intentError) return { error: "We couldn't start this upload. You may have reached the upload limit." };

  const storage = createSupabaseMediaStorage(supabase);
  const signed = await storage.createUploadToken(objectKey);
  if (signed.error || !signed.token) {
    await supabase.rpc("cancel_media_upload_intent", { p_media_id: mediaId });
    return { error: "We couldn't authorize this upload. Please try again." };
  }

  return {
    intent: {
      provider: "supabase",
      bucket: "hush-media",
      mediaId,
      objectKey,
      token: signed.token,
      mimeType,
      byteSize: input.byteSize,
      mediaKind: input.mediaKind,
    },
  };
}

export async function finalizeMediaUpload(mediaId: string): Promise<{ ok: boolean; mediaId?: string; error?: string }> {
  if (typeof mediaId !== "string" || !UUID.test(mediaId)) return { ok: false, error: "That upload could not be finalized." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Media uploads are not configured for this environment." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, error: "Sign in again to finish this upload." };
  const { data, error } = await supabase.rpc("finalize_media_upload", { p_media_id: mediaId });
  if (error || data !== mediaId) return { ok: false, error: "We couldn't verify the uploaded file. Please try again." };
  return { ok: true, mediaId };
}

export async function cancelMediaUpload(mediaId: string): Promise<void> {
  if (typeof mediaId !== "string" || !UUID.test(mediaId)) return;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { data: intent } = await supabase.from("media_upload_intents").select("object_key")
    .eq("media_id", mediaId).eq("owner_id", user.id).maybeSingle();
  if (intent?.object_key) {
    await createSupabaseMediaStorage(supabase).remove([intent.object_key]);
    await supabase.rpc("cancel_media_upload_intent", { p_media_id: mediaId });
  }
}

export async function deleteOwnedMedia(mediaId: string): Promise<{ ok: boolean; error?: string }> {
  if (typeof mediaId !== "string" || !UUID.test(mediaId)) return { ok: false, error: "That media item could not be deleted." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Media storage is not configured for this environment." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, error: "Sign in again to delete media." };
  const { data: media, error: lookupError } = await supabase.from("media").select("bucket,object_key,post_id")
    .eq("id", mediaId).eq("owner_id", user.id).maybeSingle();
  if (lookupError || !media) return { ok: false, error: "That media item is unavailable." };
  if (media.post_id) return { ok: false, error: "Media attached to a post can't be deleted here." };
  const storage = createSupabaseMediaStorage(supabase);
  const { error: storageError } = await storage.remove([media.object_key]);
  if (storageError) return { ok: false, error: "We couldn't remove the stored file. Please try again." };
  const { data, error } = await supabase.rpc("delete_media_metadata", { p_media_id: mediaId });
  if (error || data !== true) return { ok: false, error: "The file was removed, but its metadata needs cleanup." };
  return { ok: true };
}
