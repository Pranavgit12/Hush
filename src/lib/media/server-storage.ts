import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export interface MediaStorageAdapter {
  readonly provider: "supabase" | "r2";
  createUploadToken(objectKey: string): Promise<{ token: string | null; error: string | null }>;
  createReadUrls(objectKeys: string[], expiresIn: number): Promise<Array<{ objectKey: string; signedUrl: string }>>;
  remove(objectKeys: string[]): Promise<{ error: string | null }>;
}

export function createSupabaseMediaStorage(client: SupabaseClient, bucket = "hush-media"): MediaStorageAdapter {
  return {
    provider: "supabase",
    async createUploadToken(objectKey) {
      const { data, error } = await client.storage.from(bucket).createSignedUploadUrl(objectKey);
      return { token: data?.token ?? null, error: error?.message ?? null };
    },
    async createReadUrls(objectKeys, expiresIn) {
      if (objectKeys.length === 0) return [];
      const { data, error } = await client.storage.from(bucket).createSignedUrls(objectKeys, expiresIn);
      if (error || !data) return [];
      return data.flatMap((entry) => entry.signedUrl && entry.path
        ? [{ objectKey: entry.path, signedUrl: entry.signedUrl }]
        : []);
    },
    async remove(objectKeys) {
      const { error } = await client.storage.from(bucket).remove(objectKeys);
      return { error: error?.message ?? null };
    },
  };
}
