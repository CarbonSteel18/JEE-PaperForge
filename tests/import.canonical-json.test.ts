import { describe, expect, it } from "vitest";
import { canonicalPaperFixture } from "./fixtures/canonical-paper";
import { importCanonicalJson, MAX_CANONICAL_JSON_BYTES } from "../src/import/canonical-json";

describe("canonical JSON import adapter", () => {
  it("imports and normalizes a valid canonical JSON draft", () => {
    const result = importCanonicalJson(JSON.stringify(canonicalPaperFixture));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.paper.canonicalVersion).toBe(1);
      expect(result.paper.questions).toHaveLength(8);
      expect(result.paper.configuration.defaultMarking.single?.wrongMode).toBe("perOption");
    }
  });

  it("returns a readable diagnostic for malformed JSON", () => {
    const result = importCanonicalJson('{"canonicalVersion": 1,');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.diagnostics[0].code).toBe("INVALID_JSON");
  });

  it("rejects JSON that does not match the canonical model", () => {
    const invalid = JSON.stringify({ canonicalVersion: 1, unexpected: true });
    const result = importCanonicalJson(invalid);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.diagnostics.some((item) => item.code === "INVALID_CANONICAL_PAPER")).toBe(true);
    }
  });

  it("checks the UTF-8 byte size before parsing", () => {
    const oversized = "界".repeat(Math.ceil(MAX_CANONICAL_JSON_BYTES / 3) + 1);
    expect(oversized.length).toBeLessThan(MAX_CANONICAL_JSON_BYTES);
    const result = importCanonicalJson(oversized);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.diagnostics[0].code).toBe("FILE_TOO_LARGE");
  });
});
