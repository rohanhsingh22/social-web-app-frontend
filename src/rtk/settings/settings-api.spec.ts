import { describe, expect, it } from "vitest";
import { isProfileFieldVisible } from "./settings-api";

describe("message likes privacy", () => {
  it("defaults to private and follows the saved visibility setting", () => {
    expect(isProfileFieldVisible(undefined, "messageLikes")).toBe(false);
    expect(isProfileFieldVisible({ messageLikes: false }, "messageLikes")).toBe(false);
    expect(isProfileFieldVisible({ messageLikes: true }, "messageLikes")).toBe(true);
  });
});
