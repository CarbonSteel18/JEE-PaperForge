import type { AnswerKind, CanonicalPaper, MarkingScheme } from "./paper";

export type MarkingDiagnostic = {
  code: "MISSING_MARKING" | "INVALID_MATRIX_PARTIAL_CREDIT" | "TOTAL_MARKS_MISMATCH";
  message: string;
  questionId?: string;
};

export type MarkingResolution = {
  byQuestionId: Map<string, MarkingScheme>;
  diagnostics: MarkingDiagnostic[];
  maximumMarks: number | null;
  valid: boolean;
};

function getAnswerKind(question: CanonicalPaper["questions"][number]): AnswerKind {
  return question.type === "matrix" && question.mode === "interactive"
    ? "multiple"
    : question.answerType;
}

/**
 * Resolves marking using the target engine's precedence:
 * question override (whole scheme) -> section override by answer kind -> paper default.
 *
 * This function expects a structurally validated canonical document. It never
 * merges individual fields from different precedence levels.
 */
export function resolvePaperMarking(paper: CanonicalPaper): MarkingResolution {
  const sectionsById = new Map(paper.sections.map((section) => [section.id, section]));
  const byQuestionId = new Map<string, MarkingScheme>();
  const diagnostics: MarkingDiagnostic[] = [];
  let maximumMarks = 0;

  for (const question of paper.questions) {
    const answerKind = getAnswerKind(question);
    const section = sectionsById.get(question.sectionId);
    const resolved = question.marking
      ?? section?.marking?.[answerKind]
      ?? paper.configuration.defaultMarking[answerKind];

    if (!resolved) {
      diagnostics.push({
        code: "MISSING_MARKING",
        questionId: question.id,
        message: "No marking scheme is defined for question " + question.id + " (" + answerKind + ").",
      });
      continue;
    }

    byQuestionId.set(question.id, resolved);
    maximumMarks += resolved.correct;

    // The pinned target validator requires a positive question-level
    // partialPerCorrect for interactive matrices. Canonical marking may be
    // inherited, so validate the effective scheme here; the exporter must
    // materialize this resolved scheme on the emitted question.
    if (question.type === "matrix" && question.mode === "interactive" &&
        resolved.partialPerCorrect <= 0) {
      diagnostics.push({
        code: "INVALID_MATRIX_PARTIAL_CREDIT",
        questionId: question.id,
        message: "Interactive matrix question " + question.id +
          " requires a positive effective partialPerCorrect value; the resolved scheme provides " +
          resolved.partialPerCorrect + ".",
      });
    }
  }

  const hasMissingMarking = diagnostics.some((diagnostic) => diagnostic.code === "MISSING_MARKING");
  const resolvedMaximum = hasMissingMarking ? null : maximumMarks;

  if (resolvedMaximum !== null && paper.metadata.totalMarks !== undefined &&
      Math.abs(paper.metadata.totalMarks - resolvedMaximum) > 1e-9) {
    diagnostics.push({
      code: "TOTAL_MARKS_MISMATCH",
      message: "Declared totalMarks (" + paper.metadata.totalMarks +
        ") does not match resolved maximum marks (" + resolvedMaximum + ").",
    });
  }

  return {
    byQuestionId,
    diagnostics,
    maximumMarks: resolvedMaximum,
    valid: diagnostics.length === 0,
  };
}
