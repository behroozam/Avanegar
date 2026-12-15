import { describe, expect, it, vi } from "vitest";
import { cacheApiStore, selectCache } from "./opfs-cache";
import { requestPersistentStorage } from "../lib/storage";

const fakeCacheStorage = (fail = false) => {
  const map = new Map<string, Response>();
  const cache = {
    match: async (r: string) => map.get(r),
    put: async (r: string, res: Response) => {
      if (fail) throw new Error("quota");
      map.set(r, res);
    },
  };
  return { open: async () => cache } as unknown as CacheStorage;
};

describe("selectCache", () => {
  it("uses the Cache API when OPFS cannot write large files", async () => {
    const cache = selectCache({ opfs: false, cacheStorage: fakeCacheStorage() }, () => {});
    await cache!.put("https://x/model.onnx", new Response("data"));
    expect(await (await cache!.match("https://x/model.onnx"))!.text()).toBe("data");
  });

  it("returns null when no storage exists", () => {
    expect(selectCache({ opfs: false }, () => {})).toBeNull();
  });

  it("reports write failures without throwing", async () => {
    const onFail = vi.fn();
    const cache = selectCache({ opfs: false, cacheStorage: fakeCacheStorage(true) }, onFail);
    await expect(cache!.put("https://x/a", new Response("d"))).resolves.toBeUndefined();
    expect(onFail).toHaveBeenCalledTimes(1);
  });

  it("keeps entries for different profiles apart", async () => {
    const store = cacheApiStore(fakeCacheStorage());
    await store.put("https://hf/large/model.onnx", new Response("L"));
    await store.put("https://hf/lite/model.onnx", new Response("S"));
    expect(await (await store.match("https://hf/lite/model.onnx"))!.text()).toBe("S");
  });
});

describe("requestPersistentStorage", () => {
  it("calls persist once and tolerates missing support", async () => {
    const persist = vi.fn().mockResolvedValue(true);
    expect(await requestPersistentStorage({ persist })).toBe(true);
    expect(persist).toHaveBeenCalledTimes(1);
    expect(await requestPersistentStorage(undefined)).toBe(false);
    expect(await requestPersistentStorage({ persist: () => Promise.reject(new Error("x")) })).toBe(false);
  });
});
