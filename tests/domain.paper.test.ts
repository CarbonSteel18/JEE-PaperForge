import { describe, expect, it } from "vitest";
import { canonicalPaperFixture } from "./fixtures/canonical-paper";
import { validateCanonicalPaper } from "../src/domain/paper";

describe("canonical paper model v1", () => {
  it("accepts a paper with single, numerical and interactive matrix questions", () => {
    const result = validateCanonicalPaper(canonicalPaperFixture);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.questions).toHaveLength(3);
      expect(result.data.answerKey.Q3.kind).toBe("matrix");
    }
  });

  it("allows an incomplete answer key while authoring", () => {
    const draft = { ...canonicalPaperFixture, answerKey: {} };
    expect(validateCanonicalPaper(draft).success).toBe(true);
  });

  it("rejects duplicate section and question IDs", () => {
    const duplicateSection = {
      ...canonicalPaperFixture,
      sections: [...canonicalPaperFixture.sections, { ...canonicalPaperFixture.sections[0] }],
    };
    const duplicateQuestion = {
      ...canonicalPaperFixture,
      questions: [...canonicalPaperFixture.questions, { ...canonicalPaperFixture.questions[0] }],
    };
    expect(validateCanonicalPaper(duplicateSection).success).toBe(false);
    expect(validateCanonicalPaper(duplicateQuestion).success).toBe(false);
  });

  it("rejects unknown section, passage, answer-key and solution references", () => {
    const unknownSection = {
      ...canonicalPaperFixture,
      questions: canonicalPaperFixture.questions.map((question, index) =>
        index === 0 ? { ...question, sectionId: "missing" } : question
      ),
    };
    const unknownPassage = {
      ...canonicalPaperFixture,
      questions: [{
        ...canonicalPaperFixture.questions[0],
        type: "comprehension" as const,
        answerType: "single" as const,
        passageRef: "missing",
      }],
    };
    const unknownAnswer = {
      ...canonicalPaperFixture,
      answerKey: { ...canonicalPaperFixture.answerKey, MISSING: { kind: "single" as const, answer: "A" as const } },
    };
    const unknownSolution = {
      ...canonicalPaperFixture,
      solutions: { MISSING: "No question has this ID." },
    };

    expect(validateCanonicalPaper(unknownSection).success).toBe(false);
    expect(validateCanonicalPaper(unknownPassage).success).toBe(false);
    expect(validateCanonicalPaper(unknownAnswer).success).toBe(false);
    expect(validateCanonicalPaper(unknownSolution).success).toBe(false);
  });

  it("rejects answer kinds and option keys that do not match the question", () => {
    const wrongKind = {
      ...canonicalPaperFixture,
      answerKey: { ...canonicalPaperFixture.answerKey, Q1: { kind: "multiple" as const, answer: ["A"] } },
    };
    const invalidOption = {
      ...canonicalPaperFixture,
      answerKey: { ...canonicalPaperFixture.answerKey, Q1: { kind: "single" as const, answer: "E" as const } },
    };

    expect(validateCanonicalPaper(wrongKind).success).toBe(false);
    expect(validateCanonicalPaper(invalidOption).success).toBe(false);
  });

  it("rejects malformed interactive matrix answer rows", () => {
    const wrongRowCount = {
      ...canonicalPaperFixture,
      answerKey: { ...canonicalPaperFixture.answerKey, Q3: { kind: "matrix" as const, answer: [["A"]] } },
    };
    const outOfRange = {
      ...canonicalPaperFixture,
      answerKey: { ...canonicalPaperFixture.answerKey, Q3: { kind: "matrix" as const, answer: [["D"], ["A"]] } },
    };

    expect(validateCanonicalPaper(wrongRowCount).success).toBe(false);
    expect(validateCanonicalPaper(outOfRange).success).toBe(false);
  });
});
