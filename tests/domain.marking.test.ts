import { describe, expect, it } from "vitest";
import { canonicalPaperFixture } from "./fixtures/canonical-paper";
import { canonicalPaperSchema } from "../src/domain/paper";
import { resolvePaperMarking } from "../src/domain/marking";

const parseFixture = (overrides: Record<string, unknown> = {}) =>
  canonicalPaperSchema.parse({ ...canonicalPaperFixture, ...overrides });

describe("target-compatible marking resolution", () => {
  it("resolves paper defaults and calculates maximum marks across all question types", () => {
    const result = resolvePaperMarking(parseFixture());

    expect(result.valid).toBe(true);
    expect(result.diagnostics).toEqual([]);
    expect(result.maximumMarks).toBe(34);
    expect(result.byQuestionId.get("Q1")?.correct).toBe(4);
    expect(result.byQuestionId.get("Q2")?.correct).toBe(4);
    expect(result.byQuestionId.get("Q3")?.correct).toBe(6);
    expect(result.byQuestionId.get("Q7")?.correct).toBe(4);
    expect(result.byQuestionId.get("Q8")?.correct).toBe(4);
  });

  it("uses question override before section override before paper default", () => {
    const paper = parseFixture({
      metadata: {
        ...canonicalPaperFixture.metadata,
        totalMarks: undefined,
      },
      sections: [{
        ...canonicalPaperFixture.sections[0],
        marking: {
          single: { correct: 5, wrong: -2 },
          multiple: { correct: 8, wrong: -3, partialPerCorrect: 1, wrongMode: "flat" },
        },
      }],
    });

    const result = resolvePaperMarking(paper);
    expect(result.valid).toBe(true);
    expect(result.byQuestionId.get("Q1")?.correct).toBe(5);
    expect(result.byQuestionId.get("Q7")?.correct).toBe(8);
    expect(result.byQuestionId.get("Q3")?.correct).toBe(6);
    // The question-level override is a complete scheme; it does not inherit flat mode.
    expect(result.byQuestionId.get("Q3")?.wrongMode).toBe("perOption");
    expect(result.byQuestionId.get("Q3")?.partialPerCorrect).toBe(2);
    expect(result.maximumMarks).toBe(43);
  });

  it("reports every question with no applicable marking scheme", () => {
    const paper = parseFixture({
      configuration: {
        defaultMarking: {
          multiple: { correct: 4, wrong: -1, partialPerCorrect: 1 },
          numerical: { correct: 4, wrong: -1 },
        },
      },
    });

    const result = resolvePaperMarking(paper);
    expect(result.valid).toBe(false);
    expect(result.maximumMarks).toBeNull();
    expect(result.diagnostics.filter((item) => item.code === "MISSING_MARKING")).toHaveLength(5);
    expect(result.byQuestionId.has("Q3")).toBe(true);
  });

  it("flags a declared maximum that differs from resolved marking", () => {
    const paper = parseFixture({
      metadata: { ...canonicalPaperFixture.metadata, totalMarks: 35 },
    });

    const result = resolvePaperMarking(paper);
    expect(result.valid).toBe(false);
    expect(result.maximumMarks).toBe(34);
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0].code).toBe("TOTAL_MARKS_MISMATCH");
  });
});
