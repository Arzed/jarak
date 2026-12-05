import { del, put } from "@vercel/blob";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_IMAGE_SIZE_BYTES = 4 * 1024 * 1024;

export interface MediaUploadInput {
  pathname: string;
  body: Buffer;
  contentType: string;
}

export interface MediaStorage {
  upload(input: MediaUploadInput): Promise<{ url: string }>;
  delete(url: string): Promise<void>;
}

const vercelBlobStorage: MediaStorage = {
  async upload({ pathname, body, contentType }) {
    const result = await put(pathname, body, {
      access: "public",
      contentType,
      addRandomSuffix: true,
    });
    return { url: result.url };
  },
  async delete(url) {
    if (url.startsWith("https://")) {
      await del(url);
    }
  },
};

const dataUrlFallbackStorage: MediaStorage = {
  async upload({ body, contentType }) {
    const base64 = body.toString("base64");
    return { url: `data:${contentType};base64,${base64}` };
  },
  async delete() {
    // Inline data URLs require no remote deletion.
  },
};

export function createInMemoryMediaStorage(): MediaStorage & {
  uploaded: Array<{ pathname: string; contentType: string; size: number; url: string }>;
  deleted: string[];
} {
  const uploaded: Array<{
    pathname: string;
    contentType: string;
    size: number;
    url: string;
  }> = [];
  const deleted: string[] = [];

  return {
    uploaded,
    deleted,
    async upload({ pathname, body, contentType }) {
      const url = `https://stub.blob.local/${pathname}`;
      uploaded.push({ pathname, contentType, size: body.length, url });
      return { url };
    },
    async delete(url) {
      deleted.push(url);
    },
  };
}

declare global {
  var __jarakMediaStorage: MediaStorage | null | undefined;
}

export function setMediaStorage(storage: MediaStorage | null): void {
  globalThis.__jarakMediaStorage = storage;
}

export function getMediaStorage(): MediaStorage {
  if (globalThis.__jarakMediaStorage) {
    return globalThis.__jarakMediaStorage;
  }
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    return vercelBlobStorage;
  }
  return dataUrlFallbackStorage;
}
