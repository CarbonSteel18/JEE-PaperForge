// Load the exact target validator, normalizer and scorer as classic-script globals.
// @ts-ignore -- target source is intentionally preserved as browser-global JavaScript.
import "../src/compat/target-engine/paper-validator.js";
// @ts-ignore -- target source is intentionally preserved as browser-global JavaScript.
import "../src/compat/target-engine/paper-engine.js";
// @ts-ignore -- target source is intentionally preserved as browser-global JavaScript.
import "../src/compat/target-engine/scoring-engine.js";
import { describe, expect, it } from "vitest";
import { representativePaper } from "./fixtures/target-v1-representative";

type Marking = { c: number; w: number; p: number; wm: string };
type Question = {
  id: string;
  type: string;
  ans: unknown;
  mk: Marking;
  tol?: number;
};
type Section = {
  id: string;
  name: string;
  subject: string;
  questions: Question[];
};
type Result = {
  status: "c" | "p" | "w" | "u";
  marks: number;
  maxMarks: number;
  attempted: boolean;
};
type TargetGlobals = typeof globalThis & {
  PaperEngine: {
    parse: (paper: unknown) => {
      ok: boolean;
      test: { sections: Section[] } | null;
    };
  };
  PaperScoring: {
    evaluateQuestion: (question: Question, response: unknown) => Result;
    evaluatePaper: (sections: Section[], responses: Record<string, unknown>, marking: object) => {
      total: number;
      maxMarks: number;
      counts: { correct: number; partial: number; wrong: number; unattempted: number; attempted: number };
      sections: Array<{ name: string; marks: number; maxMarks: number }>;
      subjects: Array<{ subject: string; marks: number; maxMarks: number }>;
    };
  };
};

const target = globalThis as TargetGlobals;

function normalizedQuestions() {
  const parsed = target.PaperEngine.parse(representativePaper);
  if (!parsed.ok || !parsed.test) throw new Error("Compatibility fixture was rejected by the pinned target parser.");
  return parsed.test.sections.flatMap((section) => section.questions);
}

describe("pinned JEE Test Website scoring compatibility", () => {
  it("applies full, wrong and unattempted single-answer scoring", () => {
    const q = normalizedQuestions()[0];

    expect(target.PaperScoring.evaluateQuestion(q, 1)).toMatchObject({
      status: "c", marks: 4, maxMarks: 4, attempted: true,
    });
    expect(target.PaperScoring.evaluateQuestion(q, 0)).toMatchObject({
      status: "w", marks: -1, maxMarks: 4, attempted: true,
    });
    expect(target.PaperScoring.evaluateQuestion(q, null)).toMatchObject({
      status: "u", marks: 0, maxMarks: 4, attempted: false,
    });
  });

  it("applies section-level multiple-select partial credit and flat penalties", () => {
    const q = normalizedQuestions()[1];

    expect(target.PaperScoring.evaluateQuestion(q, [0])).toMatchObject({
      status: "p", marks: 1, maxMarks: 5,
    });
    expect(target.PaperScoring.evaluateQuestion(q, [0, 1])).toMatchObject({
      status: "w", marks: -1, maxMarks: 5,
    });
  });

  it("uses the per-question numerical tolerance", () => {
    const q = normalizedQuestions()[2];

    expect(target.PaperScoring.evaluateQuestion(q, "2.59")).toMatchObject({
      status: "c", marks: 3, maxMarks: 3,
    });
    expect(target.PaperScoring.evaluateQuestion(q, "2.61")).toMatchObject({
      status: "w", marks: -1, maxMarks: 3,
    });
  });

  it("uses the configured inclusive comparison but exposes decimal floating-point boundary behavior", () => {
    const q = normalizedQuestions()[2];
    const boundaryResult = target.PaperScoring.evaluateQuestion(q, "2.6");

    // The implementation uses abs(response - answer) <= tolerance. In binary
    // floating point, 2.6 - 2.5 is slightly greater than 0.1, so this decimal
    // boundary currently evaluates as wrong. Keep this as an explicit oracle.
    expect(Math.abs(2.6 - 2.5) > 0.1).toBe(true);
    expect(boundaryResult.status).toBe("w");
    expect(boundaryResult.marks).toBe(-1);
  });

  it("scores interactive matrix exact, partial and incorrect selections", () => {
    const q = normalizedQuestions()[5];

    expect(target.PaperScoring.evaluateQuestion(q, [[0], [1]])).toMatchObject({
      status: "c", marks: 6, maxMarks: 6,
    });
    expect(target.PaperScoring.evaluateQuestion(q, [[0], []])).toMatchObject({
      status: "p", marks: 2, maxMarks: 6,
    });
    expect(target.PaperScoring.evaluateQuestion(q, [[1], []])).toMatchObject({
      status: "w", marks: -1, maxMarks: 6,
    });
    expect(target.PaperScoring.evaluateQuestion(q, [[], []])).toMatchObject({
      status: "u", marks: 0, maxMarks: 6, attempted: false,
    });
  });

  it("aggregates a fully correct paper into section and subject totals", () => {
    const parsed = target.PaperEngine.parse(representativePaper);
    if (!parsed.ok || !parsed.test) throw new Error("Compatibility fixture was rejected by the pinned target parser.");

    const report = target.PaperScoring.evaluatePaper(
      parsed.test.sections,
      {
        "PF-COMP-001": 1,
        "PF-COMP-002": [0, 2],
        "PF-COMP-003": "2.5",
        "PF-COMP-004": 1,
        "PF-COMP-005": 0,
        "PF-COMP-006": [[0], [1]],
        "PF-COMP-007": 1,
      },
      {},
    );

    expect(report.total).toBe(30);
    expect(report.maxMarks).toBe(30);
    expect(report.counts).toEqual({
      correct: 7, partial: 0, wrong: 0, unattempted: 0, attempted: 7,
    });
    expect(report.sections.map((section) => section.marks)).toEqual([9, 7, 14]);
    expect(report.subjects.map((subject) => subject.subject)).toEqual([
      "Chemistry", "Mathematics", "Physics",
    ]);
  });
});
