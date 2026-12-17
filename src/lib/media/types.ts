export type MediaKind = "avatar" | "image" | "video" | "story";
export type SupportedMediaType = "image/jpeg" | "image/png" | "image/webp" | "image/avif" | "video/mp4" | "video/webm";
export type MediaProvider = "supabase" | "r2";

export type MediaUploadIntent = {
  provider: MediaProvider;
  bucket: string;
  mediaId: string;
  objectKey: string;
  token: string;
  mimeType: SupportedMediaType;
  byteSize: number;
  mediaKind: MediaKind;
};

export const MEDIA_SIZE_LIMITS: Record<MediaKind, number> = {
  avatar: 5 * 1024 * 1024,
  image: 10 * 1024 * 1024,
  video: 25 * 1024 * 1024,
  story: 25 * 1024 * 1024,
};

export const IMAGE_MIME_TYPES: SupportedMediaType[] = ["image/jpeg", "image/png", "image/webp", "image/avif"];
export const VIDEO_MIME_TYPES: SupportedMediaType[] = ["video/mp4", "video/webm"];

export function mediaExtension(mimeType: SupportedMediaType) {
  const extensions: Record<SupportedMediaType, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif",
    "video/mp4": "mp4",
    "video/webm": "webm",
  };
  return extensions[mimeType];
}
