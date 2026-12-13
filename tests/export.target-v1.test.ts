// Load the pinned target parser as the final acceptance authority for exported papers.
// @ts-ignore -- the target application exposes browser-global scripts, not ES modules.
import "../src/compat/target-engine/paper-validator.js";
// @ts-ignore -- the target application exposes browser-global scripts, not ES modules.
import "../src/compat/target-engine/paper-engine.js";
import { describe, expect, it } from "vitest";
import { canonicalPaperFixture } from "./fixtures/canonical-paper";
import { exportTargetV1, serializeTargetV1 } from "../src/export/target-v1";

type TargetParseResult = { ok: boolean; errors: Array<{ code?: string; path?: string; message?: string }> };
type TargetGlobals = typeof globalThis & {
  PaperEngine: { parse: (paper: unknown) => TargetParseResult };
};

const targetEngine = globalThis as TargetGlobals;

describe("target schemaVersion 1 exporter", () => {
  it("exports all supported question types into the target source representation", () => {
    const result = exportTargetV1(canonicalPaperFixture);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.paper.schemaVersion).toBe(1);
    expect(result.paper.metadata.totalQuestions).toBe(8);
    expect(result.paper.metadata.totalMarks).toBe(34);
    expect(result.paper.sections[0].questionCount).toBe(8);
    expect(result.paper.questions.map((question) => question.type)).toEqual([
      "single", "numerical", "matrix", "diagram", "assertion", "comprehension", "multiple", "matrix",
    ]);

    expect(result.paper.questions[0].answer).toBe("B");
    expect(result.paper.questions[0].solution).toContain("Option B");
    expect(result.paper.questions[2].matrix?.answer).toEqual([["A"], ["B", "C"]]);
    expect(result.paper.questions[7].answer).toBe("A");
    expect(result.paper.questions[3].assets).toEqual(["circuit-1"]);
    expect(result.paper.passages?.["passage-1"].text).toContain("shared passage");
  });

  it("materializes inherited marking onto an interactive matrix question", () => {
    const inheritedMatrixPaper = {
      ...canonicalPaperFixture,
      metadata: { ...canonicalPaperFixture.metadata, totalMarks: 32 },
      questions: canonicalPaperFixture.questions.map((question) =>
        question.id === "Q3" ? { ...question, marking: undefined } : question
      ),
    };
    const result = exportTargetV1(inheritedMatrixPaper);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.paper.questions[2].marking).toEqual({
      correct: 4,
      wrong: -1,
      wrongMode: "perOption",
      partialPerCorrect: 1,
    });
    const parsed = targetEngine.PaperEngine.parse(result.paper);
    expect(parsed.ok).toBe(true);
    expect(parsed.errors).toEqual([]);
  });

  it("is accepted by the actual pinned JEE Test Website parser", () => {
    const result = exportTargetV1(canonicalPaperFixture);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const parsed = targetEngine.PaperEngine.parse(result.paper);
    expect(parsed.ok).toBe(true);
    expect(parsed.errors).toEqual([]);
  });

  it("does not leak canonical-only fields into target JSON", () => {
    const result = exportTargetV1(canonicalPaperFixture);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const serialized = JSON.stringify(result.paper);
    expect(serialized).not.toContain("canonicalVersion");
    expect(serialized).not.toContain("answerKey");
    expect(serialized).not.toContain("provenance");
    expect(serialized).not.toContain("assetIds");
    expect(serialized).not.toContain('"mode":"interactive"');
    expect(result.paper.questions[0].answerType).toBeUndefined();
    expect(result.paper.questions[3].answerType).toBe("single");
  });

  it("blocks export when any question is missing its answer key", () => {
    const incomplete = {
      ...canonicalPaperFixture,
      answerKey: Object.fromEntries(
        Object.entries(canonicalPaperFixture.answerKey).filter(([questionId]) => questionId !== "Q7")
      ),
    };
    const result = exportTargetV1(incomplete);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.diagnostics.some((item) => item.code === "MISSING_ANSWER_KEY" && item.questionId === "Q7")).toBe(true);
    }
  });

  it("blocks export when marking is incomplete or declared maximum marks are wrong", () => {
    const missingMarking = {
      ...canonicalPaperFixture,
      configuration: {
        defaultMarking: {
          multiple: { correct: 4, wrong: -1, partialPerCorrect: 1 },
          numerical: { correct: 4, wrong: -1 },
        },
      },
    };
    const wrongTotal = {
      ...canonicalPaperFixture,
      metadata: { ...canonicalPaperFixture.metadata, totalMarks: 35 },
    };

    const missingResult = exportTargetV1(missingMarking);
    const totalResult = exportTargetV1(wrongTotal);
    expect(missingResult.ok).toBe(false);
    expect(totalResult.ok).toBe(false);
    if (!missingResult.ok) {
      expect(missingResult.diagnostics.some((item) => item.code === "MISSING_MARKING")).toBe(true);
    }
    if (!totalResult.ok) {
      expect(totalResult.diagnostics.some((item) => item.code === "TOTAL_MARKS_MISMATCH")).toBe(true);
    }
  });

  it("serializes valid target JSON deterministically with readable indentation", () => {
    const result = serializeTargetV1(canonicalPaperFixture);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.json).toContain('"schemaVersion": 1');
    expect(result.json).toContain('"totalQuestions": 8');
    expect(result.json.endsWith("\n")).toBe(false);
    expect(JSON.parse(result.json).metadata.totalMarks).toBe(34);
  });
});
