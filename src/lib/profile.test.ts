import { describe, expect, it } from "vitest";
import { chooseDefaultProfile, readStoredProfile, resolveProfile, writeStoredProfile, type DeviceSignals } from "./profile";

const desktop: DeviceSignals = { mobileUa: false, ios: false, coarsePointer: false, deviceMemory: 8, webgpu: true };
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("chooseDefaultProfile", () => {
  it("picks large on a capable desktop", () => {
    expect(chooseDefaultProfile(desktop)).toBe("large");
  });
  it("picks lite on phones and tablets", () => {
    expect(chooseDefaultProfile({ ...desktop, mobileUa: true, coarsePointer: true })).toBe("lite");
    expect(chooseDefaultProfile({ ...desktop, ios: true, coarsePointer: true })).toBe("lite");
    expect(chooseDefaultProfile({ ...desktop, coarsePointer: true })).toBe("lite");
  });
  it("picks lite without WebGPU", () => {
    expect(chooseDefaultProfile({ ...desktop, webgpu: false })).toBe("lite");
  });
  it("picks lite on low memory but not when memory is unknown", () => {
    expect(chooseDefaultProfile({ ...desktop, deviceMemory: 4 })).toBe("lite");
    expect(chooseDefaultProfile({ ...desktop, deviceMemory: undefined })).toBe("large");
  });
});

describe("stored profile", () => {
  it("round-trips and wins over the default", () => {
    const store = memory();
    writeStoredProfile(store, "large");
    expect(resolveProfile({ ...desktop, mobileUa: true }, store)).toBe("large");
  });
  it("ignores corrupted values and falls back to the default", () => {
    const store = memory();
    store.setItem("avanegar.profile", "huge");
    expect(readStoredProfile(store)).toBeNull();
    expect(resolveProfile({ ...desktop, mobileUa: true }, store)).toBe("lite");
  });
  it("survives blocked storage", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(() => writeStoredProfile(blocked, "lite")).not.toThrow();
    expect(resolveProfile(desktop, blocked)).toBe("large");
    expect(resolveProfile(desktop, undefined)).toBe("large");
  });
});
