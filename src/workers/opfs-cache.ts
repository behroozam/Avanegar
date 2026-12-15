/**
 * Cache for Transformers.js backed by the Origin Private File System.
 * The Cache API fails to store very large responses (e.g. the 370 MB encoder) in Chrome.
 */
const DIR = "model-cache";

const toKey = (req: Request | string): string => {
  const url = typeof req === "string" ? req : req.url;
  let h = 5381;
  for (let i = 0; i < url.length; i++) h = ((h << 5) + h + url.charCodeAt(i)) >>> 0;
  return `${url.replace(/[^a-zA-Z0-9.]+/g, "_").slice(-120)}_${h.toString(16)}`;
};

async function dir(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(DIR, { create: true });
}

/** Safari has `getDirectory` but no `createWritable`, so OPFS is only usable when both exist. */
export function opfsAvailable(): boolean {
  return (
    typeof navigator !== "undefined" &&
    !!navigator.storage?.getDirectory &&
    typeof FileSystemFileHandle !== "undefined" &&
    "createWritable" in FileSystemFileHandle.prototype
  );
}

export const opfsCache = {
  async match(req: Request | string): Promise<Response | undefined> {
    try {
      const d = await dir();
      const file = await (await d.getFileHandle(toKey(req))).getFile();
      if (file.size === 0) return undefined;
      return new Response(file, { headers: { "content-length": String(file.size) } });
    } catch {
      return undefined;
    }
  },

  async put(req: Request | string, res: Response): Promise<void> {
    const d = await dir();
    const handle = await d.getFileHandle(toKey(req), { create: true });
    // The writable commits atomically on close, so an interrupted download never leaves a partial file.
    const writable = await handle.createWritable();
    if (res.body) await res.body.pipeTo(writable);
    else await writable.close();
  },
};

export interface ModelCache {
  match(req: Request | string): Promise<Response | undefined>;
  put(req: Request | string, res: Response): Promise<void>;
}

const CACHE_NAME = "avanegar-models";

/** Cache API store; fine for the lightweight profile's files (each below about 80 MB). */
export function cacheApiStore(storage: CacheStorage): ModelCache {
  return {
    async match(req) {
      try {
        return await (await storage.open(CACHE_NAME)).match(req);
      } catch {
        return undefined;
      }
    },
    async put(req, res) {
      await (await storage.open(CACHE_NAME)).put(req, res);
    },
  };
}

/**
 * Picks OPFS when it can write large files, otherwise the Cache API, otherwise no cache.
 * Write failures never break loading; they are reported once through `onWriteFail`.
 */
export function selectCache(
  caps: { opfs: boolean; cacheStorage?: CacheStorage },
  onWriteFail: () => void,
): ModelCache | null {
  const store: ModelCache | null = caps.opfs ? opfsCache : caps.cacheStorage ? cacheApiStore(caps.cacheStorage) : null;
  if (!store) return null;
  return {
    match: (req) => store.match(req),
    async put(req, res) {
      try {
        await store.put(req, res);
      } catch {
        onWriteFail();
      }
    },
  };
}
