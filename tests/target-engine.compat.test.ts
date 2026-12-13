// Load the exact classic-script snapshots in dependency order.
// @ts-ignore -- the target application exposes browser-global scripts, not ES modules.
import "../src/compat/target-engine/paper-validator.js";
// @ts-ignore -- the target application exposes browser-global scripts, not ES modules.
import "../src/compat/target-engine/paper-engine.js";
import { describe, expect, it } from "vitest";
import { representativePaper } from "./fixtures/target-v1-representative";

type Marking = { c: number; w: number; p: number; wm: string };
type NormalizedQuestion = {
  id: string;
  type: string;
  ans: unknown;
  mk: Marking;
  q: string;
  tol?: number;
  passage?: string | null;
  matrix?: { left: string[]; right: string[] } | null;
};
type NormalizedTest = {
  sections: Array<{ id: string; questions: NormalizedQuestion[] }>;
};
type ValidationError = { path: string; message: string; code: string };
type ParseResult = {
  ok: boolean;
  errors: ValidationError[];
  test: NormalizedTest | null;
  validation?: { resolvedMaximum: number };
};
type TargetGlobals = typeof globalThis & {
  PaperEngine: { parse: (paper: unknown) => ParseResult };
  PaperValidator: { validate: (paper: unknown) => { valid: boolean; errors: ValidationError[] } };
};

const target = globalThis as TargetGlobals;

describe("pinned JEE Test Website schemaVersion 1 compatibility", () => {
  it("accepts a representative paper covering all seven source question types", () => {
    const result = target.PaperEngine.parse(representativePaper);

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.validation?.resolvedMaximum).toBe(30);
    expect(result.test?.sections).toHaveLength(3);

    const questions = result.test!.sections.flatMap((section) => section.questions);
    expect(questions.map((question) => question.id)).toEqual([
      "PF-COMP-001",
      "PF-COMP-002",
      "PF-COMP-003",
      "PF-COMP-004",
      "PF-COMP-005",
      "PF-COMP-006",
      "PF-COMP-007",
    ]);
    expect(questions.map((question) => question.type)).toEqual([
      "mcq", "multi", "integer", "mcq", "mcq", "matrix", "mcq",
    ]);
  });

  it("resolves paper defaults, section overrides and question overrides", () => {
    const result = target.PaperEngine.parse(representativePaper);
    const questions = result.test!.sections.flatMap((section) => section.questions);

    expect(questions[0].mk).toEqual({ c: 4, w: -1, p: 0, wm: "perOption" });
    expect(questions[1].mk).toEqual({ c: 5, w: -2, p: 1, wm: "flat" });
    expect(questions[2].mk).toEqual({ c: 3, w: -1, p: 0, wm: "perOption" });
    expect(questions[5].mk).toEqual({ c: 6, w: -1, p: 2, wm: "perOption" });
  });

  it("normalizes option keys, numerical tolerance and interactive matrix answers", () => {
    const result = target.PaperEngine.parse(representativePaper);
    const questions = result.test!.sections.flatMap((section) => section.questions);

    expect(questions[0].ans).toBe(1);
    expect(questions[1].ans).toEqual([0, 2]);
    expect(questions[2].ans).toBe(2.5);
    expect(questions[2].tol).toBe(0.1);
    expect(questions[5].ans).toEqual([[0], [1]]);
    expect(questions[5].matrix?.left).toEqual(["Left item 1", "Left item 2"]);
  });

  it("resolves shared passages and substitutes named asset placeholders", () => {
    const result = target.PaperEngine.parse(representativePaper);
    const questions = result.test!.sections.flatMap((section) => section.questions);

    expect(questions[3].q).toContain("<img");
    expect(questions[3].q).toContain("https://example.com/circuit.png");
    expect(questions[6].passage).toContain("shared passage");
  });

  it("rejects a paper whose declared maximum marks do not match resolved marking", () => {
    const invalid = structuredClone(representativePaper);
    const result = target.PaperEngine.parse({
      ...invalid,
      metadata: { ...invalid.metadata, totalMarks: 29 },
    });

    expect(result.ok).toBe(false);
    expect(result.test).toBeNull();
    expect(result.errors.some((error) => error.path === "metadata.totalMarks")).toBe(true);
  });

  it("rejects unsupported schema versions before normalization", () => {
    const result = target.PaperEngine.parse({
      ...representativePaper,
      schemaVersion: 2,
    });

    expect(result.ok).toBe(false);
    expect(result.errors.some((error) => error.code === "UNSUPPORTED_SCHEMA_VERSION")).toBe(true);
  });
  it("rejects duplicate question IDs and unknown section references", () => {
    const duplicate = {
      ...representativePaper,
      questions: representativePaper.questions.map((question, index) =>
        index === 1 ? { ...question, id: "PF-COMP-001" } : question
      ),
    };
    const duplicateResult = target.PaperEngine.parse(duplicate);
    expect(duplicateResult.ok).toBe(false);
    expect(duplicateResult.errors.some((error) => error.code === "DUPLICATE_ID")).toBe(true);

    const unknownSection = {
      ...representativePaper,
      questions: representativePaper.questions.map((question, index) =>
        index === 0 ? { ...question, section: "missing-section" } : question
      ),
    };
    const sectionResult = target.PaperEngine.parse(unknownSection);
    expect(sectionResult.ok).toBe(false);
    expect(sectionResult.errors.some((error) => error.code === "UNKNOWN_SECTION")).toBe(true);
  });

  it("rejects invalid option keys and section question-count mismatches", () => {
    const invalidAnswer = {
      ...representativePaper,
      questions: representativePaper.questions.map((question, index) =>
        index === 0 ? { ...question, answer: "Z" } : question
      ),
    };
    const answerResult = target.PaperEngine.parse(invalidAnswer);
    expect(answerResult.ok).toBe(false);
    expect(answerResult.errors.some((error) => error.code === "INVALID_ANSWER")).toBe(true);

    const invalidCount = {
      ...representativePaper,
      sections: representativePaper.sections.map((section, index) =>
        index === 0 ? { ...section, questionCount: 3 } : section
      ),
    };
    const countResult = target.PaperEngine.parse(invalidCount);
    expect(countResult.ok).toBe(false);
    expect(countResult.errors.some((error) => error.code === "COUNT_MISMATCH")).toBe(true);
  });

  it("rejects missing shared passages, missing asset references and malformed matrix answers", () => {
    const missingPassage = { ...representativePaper, passages: {} };
    const passageResult = target.PaperEngine.parse(missingPassage);
    expect(passageResult.ok).toBe(false);
    expect(passageResult.errors.some((error) => error.code === "UNKNOWN_PASSAGE")).toBe(true);

    const missingAsset = { ...representativePaper, assets: {} };
    const assetResult = target.PaperEngine.parse(missingAsset);
    expect(assetResult.ok).toBe(false);
    expect(assetResult.errors.some((error) => error.code === "MISSING_ASSET")).toBe(true);

    const matrixQuestion = representativePaper.questions[5];
    const malformedMatrix = {
      ...representativePaper,
      questions: [
        ...representativePaper.questions.slice(0, 5),
        { ...matrixQuestion, matrix: { ...matrixQuestion.matrix, answer: [["A"]] } },
        ...representativePaper.questions.slice(6),
      ],
    };
    const matrixResult = target.PaperEngine.parse(malformedMatrix);
    expect(matrixResult.ok).toBe(false);
    expect(matrixResult.errors.some((error) => error.code === "INVALID_MATRIX_ANSWER")).toBe(true);
  });

  it("rejects invalid marking and oversized interactive matrices", () => {
    const invalidMarking = {
      ...representativePaper,
      sections: [
        {
          ...representativePaper.sections[0],
          marking: {
            multiple: { correct: 5, wrong: 2, partialPerCorrect: 1, wrongMode: "flat" },
          },
        },
        ...representativePaper.sections.slice(1),
      ],
    };
    const markingResult = target.PaperEngine.parse(invalidMarking);
    expect(markingResult.ok).toBe(false);
    expect(markingResult.errors.some((error) => error.code === "INVALID_MARKS")).toBe(true);

    const matrixQuestion = representativePaper.questions[5];
    const tooLargeMatrix = {
      ...representativePaper,
      questions: [
        ...representativePaper.questions.slice(0, 5),
        {
          ...matrixQuestion,
          matrix: {
            ...matrixQuestion.matrix,
            left: Array.from({ length: 27 }, (_, i) => "Left " + (i + 1)),
          },
        },
        ...representativePaper.questions.slice(6),
      ],
    };
    const matrixResult = target.PaperEngine.parse(tooLargeMatrix);
    expect(matrixResult.ok).toBe(false);
    expect(matrixResult.errors.some((error) => error.code === "MATRIX_SIZE_LIMIT")).toBe(true);
  });

});
