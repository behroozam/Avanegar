import { describe, expect, it } from "vitest";
import { isMeteredConnection } from "./connection";

describe("isMeteredConnection", () => {
  it("is false when the API is missing or the connection is fast and wired", () => {
    expect(isMeteredConnection({})).toBe(false);
    expect(isMeteredConnection({ connection: { type: "wifi", effectiveType: "4g" } })).toBe(false);
  });
  it("detects cellular, data saver and slow connections", () => {
    expect(isMeteredConnection({ connection: { type: "cellular" } })).toBe(true);
    expect(isMeteredConnection({ connection: { saveData: true } })).toBe(true);
    expect(isMeteredConnection({ connection: { effectiveType: "3g" } })).toBe(true);
  });
});
