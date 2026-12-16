import { describe, expect, it } from "vitest";
import { sanitizeReturnTo, spotlightReturnTo } from "./authNavigation";

describe("authentication return destinations", () => {
  it("preserves a selected public-preview post", () => {
    const destination = spotlightReturnTo("secret-crush");
    expect(sanitizeReturnTo(destination)).toBe("/?focus=secret-crush#spotlight");
  });

  it("rejects external, unknown, and non-preview destinations", () => {
    expect(sanitizeReturnTo("https://example.com/")).toBe("/");
    expect(sanitizeReturnTo("/private/account")).toBe("/");
    expect(sanitizeReturnTo("/?focus=not-a-preview")).toBe("/");
  });
});
