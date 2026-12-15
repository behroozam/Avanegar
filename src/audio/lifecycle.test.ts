import { describe, expect, it, vi } from "vitest";
import { keepScreenOn, watchPageHidden } from "./lifecycle";

const target = () => {
  const l = new Map<string, Set<() => void>>();
  return {
    visibilityState: "visible",
    addEventListener: (t: string, f: () => void) => void (l.get(t) ?? l.set(t, new Set()).get(t)!).add(f),
    removeEventListener: (t: string, f: () => void) => void l.get(t)?.delete(f),
    emit: (t: string) => l.get(t)?.forEach((f) => f()),
  };
};

describe("watchPageHidden", () => {
  it("fires once when the page becomes hidden", () => {
    const doc = target();
    const win = target();
    const cb = vi.fn();
    watchPageHidden(cb, doc, win);
    doc.emit("visibilitychange");
    expect(cb).not.toHaveBeenCalled();
    doc.visibilityState = "hidden";
    doc.emit("visibilitychange");
    win.emit("pagehide");
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("fires on pagehide and stops after unsubscribe", () => {
    const doc = target();
    const win = target();
    const cb = vi.fn();
    const off = watchPageHidden(cb, doc, win);
    off();
    win.emit("pagehide");
    expect(cb).not.toHaveBeenCalled();
  });
});

describe("keepScreenOn", () => {
  it("requests and releases a screen wake lock", async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn().mockResolvedValue({ release });
    const off = await keepScreenOn({ wakeLock: { request } });
    expect(request).toHaveBeenCalledWith("screen");
    off();
    expect(release).toHaveBeenCalled();
  });

  it("tolerates missing or failing support", async () => {
    await expect(keepScreenOn({})).resolves.toBeTypeOf("function");
    const off = await keepScreenOn({ wakeLock: { request: () => Promise.reject(new Error("no")) } });
    expect(() => off()).not.toThrow();
  });
});
