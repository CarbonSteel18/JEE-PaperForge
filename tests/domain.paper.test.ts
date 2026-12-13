import { describe, expect, it } from "vitest";
import { canonicalPaperFixture } from "./fixtures/canonical-paper";
import { validateCanonicalPaper } from "../src/domain/paper";

describe("canonical paper model v1", () => {
  it("accepts a paper with single, numerical and interactive matrix questions", () => {
    const result = validateCanonicalPaper(canonicalPaperFixture);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.questions).toHaveLength(8);
      expect(result.data.questions.map((question) => question.type)).toEqual([
        "single", "numerical", "matrix", "diagram", "assertion", "comprehension", "multiple", "matrix",
      ]);
      expect(result.data.questions[2].type === "matrix" && result.data.questions[2].mode).toBe("interactive");
      expect(result.data.questions[7].type === "matrix" && result.data.questions[7].mode).toBe("legacy");
      expect(result.data.answerKey.Q3.kind).toBe("matrix");
      expect(result.data.provenance?.Q1.sourceFormat).toBe("manual");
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


  it("accepts non-empty section IDs without imposing target-incompatible character restrictions", () => {
    const sectionId = "Physics & Chemistry";
    const paper = {
      ...canonicalPaperFixture,
      sections: [{ ...canonicalPaperFixture.sections[0], id: sectionId }],
      questions: canonicalPaperFixture.questions.map((question) => ({
        ...question,
        sectionId,
      })),
    };
    expect(validateCanonicalPaper(paper).success).toBe(true);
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
      questions: canonicalPaperFixture.questions.map((question, index) =>
        index === 0 ? {
          ...question,
          type: "comprehension" as const,
          answerType: "single" as const,
          passageRef: "missing",
        } : question
      ),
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

  it("requires a passage for comprehension and resolves every named asset", () => {
    const missingPassage = {
      ...canonicalPaperFixture,
      questions: canonicalPaperFixture.questions.map((question, index) =>
        index === 5 ? { ...question, passageRef: undefined } : question
      ),
    };
    const missingAsset = {
      ...canonicalPaperFixture,
      questions: canonicalPaperFixture.questions.map((question, index) =>
        index === 3 ? { ...question, assetIds: ["not-present"] } : question
      ),
    };
    expect(validateCanonicalPaper(missingPassage).success).toBe(false);
    expect(validateCanonicalPaper(missingAsset).success).toBe(false);
  });

  it("allows interactive matrices to inherit marking from section or paper defaults", () => {
    const withoutQuestionMarking = {
      ...canonicalPaperFixture,
      questions: canonicalPaperFixture.questions.map((question, index) =>
        index === 2 ? { ...question, marking: undefined } : question
      ),
    };
    const withSectionMarking = {
      ...withoutQuestionMarking,
      sections: [{ ...canonicalPaperFixture.sections[0], marking: {
        multiple: { correct: 6, wrong: -1, partialPerCorrect: 2 },
      } }],
    };
    const withPaperDefault = {
      ...withoutQuestionMarking,
      configuration: {
        ...canonicalPaperFixture.configuration,
        defaultMarking: {
          ...canonicalPaperFixture.configuration.defaultMarking,
          multiple: { correct: 6, wrong: -1, partialPerCorrect: 2 },
        },
      },
    };

    expect(validateCanonicalPaper(withoutQuestionMarking).success).toBe(true);
    expect(validateCanonicalPaper(withSectionMarking).success).toBe(true);
    expect(validateCanonicalPaper(withPaperDefault).success).toBe(true);
  });

  it("does not decide effective matrix marking during structural validation", () => {
    const matrixWithoutPartialCredit = {
      ...canonicalPaperFixture,
      questions: canonicalPaperFixture.questions.map((question, index) =>
        index === 2 ? { ...question, marking: { correct: 6, wrong: -1, partialPerCorrect: 0 } } : question
      ),
    };
    expect(validateCanonicalPaper(matrixWithoutPartialCredit).success).toBe(true);
  });

  it("keeps solutions outside question prompt records and limits option keys to A-Z", () => {
    const embeddedSolution = {
      ...canonicalPaperFixture,
      questions: canonicalPaperFixture.questions.map((question, index) =>
        index === 0 ? { ...question, solution: "This must live in the solutions map." } : question
      ),
    };
    const tooManyOptions = {
      ...canonicalPaperFixture,
      questions: canonicalPaperFixture.questions.map((question, index) =>
        index === 0 ? { ...question, options: Array.from({ length: 27 }, (_, option) => "Option " + option) } : question
      ),
    };
    expect(validateCanonicalPaper(embeddedSolution).success).toBe(false);
    expect(validateCanonicalPaper(tooManyOptions).success).toBe(false);
  });

  it("rejects provenance entries for unknown questions", () => {
    const unknownProvenance = {
      ...canonicalPaperFixture,
      provenance: {
        ...canonicalPaperFixture.provenance,
        MISSING: { sourceFormat: "pdf" as const },
      },
    };
    expect(validateCanonicalPaper(unknownProvenance).success).toBe(false);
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
