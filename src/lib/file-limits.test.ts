import { describe, expect, it } from "vitest";
import { checkFileLimits, limitsFor } from "./file-limits";

const MB = 1024 * 1024;
const phone = limitsFor(true, "lite");

describe("checkFileLimits", () => {
  it("accepts files under and exactly at the limits", () => {
    expect(checkFileLimits(10 * MB, 60, phone).ok).toBe(true);
    expect(checkFileLimits(phone.maxBytes, phone.maxSeconds, phone).ok).toBe(true);
  });
  it("rejects files over the size or duration limit with a message", () => {
    const big = checkFileLimits(phone.maxBytes + 1, 60, phone);
    const long = checkFileLimits(MB, phone.maxSeconds + 1, phone);
    expect(big.ok).toBe(false);
    expect(long.ok).toBe(false);
    expect(!long.ok && long.message).toContain("دقیقه");
  });
  it("checks only the size when the duration is unknown", () => {
    expect(checkFileLimits(MB, null, phone).ok).toBe(true);
  });
  it("is stricter for phones than desktops and for the large model on phones", () => {
    expect(limitsFor(true, "lite").maxSeconds).toBeLessThan(limitsFor(false, "lite").maxSeconds);
    expect(limitsFor(true, "large").maxSeconds).toBeLessThan(limitsFor(true, "lite").maxSeconds);
  });
});
