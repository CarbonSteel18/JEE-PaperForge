import {
  canonicalPaperSchema,
  type AnswerKeyEntry,
  type AnswerKind,
  type CanonicalPaper,
  type MarkingScheme,
} from "../domain/paper";
import { resolvePaperMarking } from "../domain/marking";

type TargetMarking = {
  correct: number;
  wrong: number;
  wrongMode: "flat" | "perOption";
  partialPerCorrect: number;
};

type TargetMatrix = {
  leftTitle?: string;
  rightTitle?: string;
  left: string[];
  right: string[];
  answer?: string[][];
};

export type TargetV1Question = {
  id: string;
  section: string;
  type: CanonicalPaper["questions"][number]["type"];
  chapter?: string | null;
  answerType?: AnswerKind;
  statement?: string;
  assertion?: string;
  reason?: string;
  options?: string[];
  answer?: string | string[] | number;
  tolerance?: number;
  passage?: string;
  passageRef?: string;
  matrix?: TargetMatrix;
  marking?: TargetMarking;
  assets?: string[];
  solution?: string;
};

export type TargetV1Paper = {
  schemaVersion: 1;
  metadata: {
    title: string;
    exam: string;
    category: "JEE Main" | "JEE Advanced" | "BITSAT" | "Custom";
    language: string;
    durationMinutes: number;
    totalMarks: number;
    totalQuestions: number;
    year?: number | null;
    session?: string | null;
    paperNumber?: string | number | null;
    created?: string | null;
    source?: string | null;
  };
  configuration: {
    defaultMarking: Partial<Record<AnswerKind, TargetMarking>>;
    navigation?: {
      freeSectionNavigation: boolean;
      revisitQuestions: boolean;
    };
  };
  sections: Array<{
    id: string;
    name: string;
    subject: string;
    questionCount: number;
    marking?: Partial<Record<AnswerKind, TargetMarking>>;
  }>;
  questions: TargetV1Question[];
  passages?: Record<string, { text: string }>;
  assets?: Record<string, { src: string; alt?: string }>;
};

export type ExportDiagnostic = {
  code: string;
  message: string;
  path?: string;
  questionId?: string;
};

export type TargetExportResult =
  | { ok: true; paper: TargetV1Paper; diagnostics: [] }
  | { ok: false; diagnostics: ExportDiagnostic[] };

function toTargetMarking(marking: MarkingScheme): TargetMarking {
  return {
    correct: marking.correct,
    wrong: marking.wrong,
    wrongMode: marking.wrongMode,
    partialPerCorrect: marking.partialPerCorrect,
  };
}

function toTargetMarkingByKind(
  marking: Partial<Record<AnswerKind, MarkingScheme>>,
): Partial<Record<AnswerKind, TargetMarking>> {
  const result: Partial<Record<AnswerKind, TargetMarking>> = {};
  for (const kind of ["single", "multiple", "numerical"] as const) {
    if (marking[kind]) result[kind] = toTargetMarking(marking[kind]);
  }
  return result;
}

function answerForTarget(
  questionId: string,
  entry: AnswerKeyEntry,
): Pick<TargetV1Question, "answer"> {
  if (entry.kind === "single" || entry.kind === "numerical") {
    return { answer: entry.answer };
  }
  if (entry.kind === "multiple") {
    return { answer: [...entry.answer] };
  }
  throw new Error("Interactive matrix answer must be exported inside matrix.answer for " + questionId + ".");
}

function buildQuestion(
  question: CanonicalPaper["questions"][number],
  answerEntry: AnswerKeyEntry,
  marking: MarkingScheme,
  solution: string | undefined,
): TargetV1Question {
  const target: TargetV1Question = {
    id: question.id,
    section: question.sectionId,
    type: question.type,
  };

  if (question.chapter !== undefined) target.chapter = question.chapter;
  if ("statement" in question) target.statement = question.statement;
  if ("assertion" in question) target.assertion = question.assertion;
  if ("reason" in question) target.reason = question.reason;
  if ("options" in question) target.options = [...question.options];
  if ("tolerance" in question) target.tolerance = question.tolerance;
  if ("passage" in question && question.passage !== undefined) target.passage = question.passage;
  if ("passageRef" in question && question.passageRef !== undefined) target.passageRef = question.passageRef;

  if (question.type === "diagram" || question.type === "assertion" ||
      question.type === "matrix" || question.type === "comprehension") {
    target.answerType = question.answerType;
  }

  if (question.type === "matrix") {
    const matrix: TargetMatrix = {
      left: [...question.matrix.left],
      right: [...question.matrix.right],
    };
    if (question.matrix.leftTitle !== undefined) matrix.leftTitle = question.matrix.leftTitle;
    if (question.matrix.rightTitle !== undefined) matrix.rightTitle = question.matrix.rightTitle;

    if (question.mode === "interactive") {
      if (answerEntry.kind !== "matrix") {
        throw new Error("Interactive matrix question " + question.id + " requires a matrix answer key.");
      }
      matrix.answer = answerEntry.answer.map((row) => [...row]);
    } else {
      Object.assign(target, answerForTarget(question.id, answerEntry));
    }
    target.matrix = matrix;
  } else {
    Object.assign(target, answerForTarget(question.id, answerEntry));
  }

  // Materialize the effective scheme so exported behavior is independent of inheritance.\n  // The target validator specifically requires positive question-level matrix partial credit.\n  target.marking = toTargetMarking(marking);
  if (question.assetIds && question.assetIds.length > 0) target.assets = [...question.assetIds];
  if (solution !== undefined) target.solution = solution;

  return target;
}

/**
 * Converts a validated canonical authoring document into target schemaVersion 1.
 * Export is blocked until every question has an answer key and every question has
 * a resolved marking scheme. Provenance is intentionally omitted from the target.
 */
export function exportTargetV1(input: unknown): TargetExportResult {
  const parsed = canonicalPaperSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      diagnostics: parsed.error.issues.map((issue) => ({
        code: "INVALID_CANONICAL_PAPER",
        path: issue.path.join("."),
        message: issue.message,
      })),
    };
  }

  const paper = parsed.data;
  const diagnostics: ExportDiagnostic[] = [];
  const marking = resolvePaperMarking(paper);

  for (const diagnostic of marking.diagnostics) {
    diagnostics.push({
      code: diagnostic.code,
      message: diagnostic.message,
      questionId: diagnostic.questionId,
    });
  }

  for (const question of paper.questions) {
    if (!paper.answerKey[question.id]) {
      diagnostics.push({
        code: "MISSING_ANSWER_KEY",
        questionId: question.id,
        message: "Question " + question.id + " has no answer-key entry.",
      });
    }
  }

  if (diagnostics.length > 0 || marking.maximumMarks === null) {
    return { ok: false, diagnostics };
  }

  const sections = paper.sections.map((section) => {
    const sectionQuestions = paper.questions.filter((question) => question.sectionId === section.id);
    const targetSection: TargetV1Paper["sections"][number] = {
      id: section.id,
      name: section.name,
      subject: section.subject,
      questionCount: sectionQuestions.length,
    };
    if (section.marking) targetSection.marking = toTargetMarkingByKind(section.marking);
    return targetSection;
  });

  const questions = paper.questions.map((question) =>
    buildQuestion(question, paper.answerKey[question.id]!, marking.byQuestionId.get(question.id)!, paper.solutions[question.id])
  );

  const metadata: TargetV1Paper["metadata"] = {
    title: paper.metadata.title,
    exam: paper.metadata.exam,
    category: paper.metadata.category,
    language: paper.metadata.language,
    durationMinutes: paper.metadata.durationMinutes,
    totalMarks: marking.maximumMarks,
    totalQuestions: paper.questions.length,
  };
  if (paper.metadata.year !== undefined) metadata.year = paper.metadata.year;
  if (paper.metadata.session !== undefined) metadata.session = paper.metadata.session;
  if (paper.metadata.paperNumber !== undefined) metadata.paperNumber = paper.metadata.paperNumber;
  if (paper.metadata.created !== undefined) metadata.created = paper.metadata.created;
  if (paper.metadata.source !== undefined) metadata.source = paper.metadata.source;

  const configuration: TargetV1Paper["configuration"] = {
    defaultMarking: toTargetMarkingByKind(paper.configuration.defaultMarking),
  };
  if (paper.configuration.navigation) {
    configuration.navigation = { ...paper.configuration.navigation };
  }

  const targetPaper: TargetV1Paper = {
    schemaVersion: 1,
    metadata,
    configuration,
    sections,
    questions,
  };

  if (paper.passages) targetPaper.passages = structuredClone(paper.passages);
  if (paper.assets) targetPaper.assets = structuredClone(paper.assets);

  return { ok: true, paper: targetPaper, diagnostics: [] };
}

export function serializeTargetV1(input: unknown):
  | { ok: true; json: string; diagnostics: [] }
  | { ok: false; diagnostics: ExportDiagnostic[] } {
  const result = exportTargetV1(input);
  if (!result.ok) return result;
  return {
    ok: true,
    json: JSON.stringify(result.paper, null, 2),
    diagnostics: [],
  };
}
