import { z } from "zod";

export const OPTION_KEYS = [
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M",
  "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z",
] as const;

export const optionKeySchema = z.enum(OPTION_KEYS);
export const answerKindSchema = z.enum(["single", "multiple", "numerical"]);
export const sourceQuestionTypeSchema = z.enum([
  "single", "multiple", "numerical", "diagram", "assertion", "matrix", "comprehension",
]);

export const markingSchemeSchema = z.object({
  correct: z.number().finite().positive(),
  wrong: z.number().finite().max(0),
  wrongMode: z.enum(["flat", "perOption"]).default("perOption"),
  partialPerCorrect: z.number().finite().min(0).default(0),
}).strict();

export const markingByKindSchema = z.object({
  single: markingSchemeSchema.optional(),
  multiple: markingSchemeSchema.optional(),
  numerical: markingSchemeSchema.optional(),
}).strict();

export const paperMetadataSchema = z.object({
  title: z.string().trim().min(1),
  exam: z.string().trim().min(1),
  category: z.enum(["JEE Main", "JEE Advanced", "BITSAT", "Custom"]),
  language: z.string().trim().min(1),
  durationMinutes: z.number().int().positive(),
  totalMarks: z.number().finite().positive().optional(),
  year: z.number().int().min(1900).max(2200).nullable().optional(),
  session: z.string().nullable().optional(),
  created: z.string().nullable().optional(),
  paperNumber: z.union([z.string(), z.number().int()]).nullable().optional(),
  source: z.string().nullable().optional(),
}).strict();

const questionBase = {
  id: z.string().trim().min(1),
  sectionId: z.string().trim().regex(/^[A-Za-z0-9_-]+$/),
  chapter: z.string().nullable().optional(),
  marking: markingSchemeSchema.optional(),
  assetIds: z.array(z.string().trim().min(1)).optional(),
};

const optionList = z.array(z.string().trim().min(1)).min(2).max(26);

const singleQuestion = z.object({
  ...questionBase,
  type: z.literal("single"),
  answerType: z.literal("single"),
  statement: z.string().trim().min(1),
  options: optionList,
}).strict();

const multipleQuestion = z.object({
  ...questionBase,
  type: z.literal("multiple"),
  answerType: z.literal("multiple"),
  statement: z.string().trim().min(1),
  options: optionList,
}).strict();

const numericalQuestion = z.object({
  ...questionBase,
  type: z.literal("numerical"),
  answerType: z.literal("numerical"),
  statement: z.string().trim().min(1),
  tolerance: z.number().finite().min(0).default(0),
}).strict();

const diagramQuestion = z.discriminatedUnion("answerType", [
  z.object({
    ...questionBase,
    type: z.literal("diagram"),
    answerType: z.literal("single"),
    statement: z.string().trim().min(1),
    options: optionList,
  }).strict(),
  z.object({
    ...questionBase,
    type: z.literal("diagram"),
    answerType: z.literal("multiple"),
    statement: z.string().trim().min(1),
    options: optionList,
  }).strict(),
  z.object({
    ...questionBase,
    type: z.literal("diagram"),
    answerType: z.literal("numerical"),
    statement: z.string().trim().min(1),
    tolerance: z.number().finite().min(0).default(0),
  }).strict(),
]);

const assertionQuestion = z.discriminatedUnion("answerType", [
  z.object({
    ...questionBase,
    type: z.literal("assertion"),
    answerType: z.literal("single"),
    assertion: z.string().trim().min(1),
    reason: z.string().trim().min(1),
    options: optionList,
  }).strict(),
  z.object({
    ...questionBase,
    type: z.literal("assertion"),
    answerType: z.literal("multiple"),
    assertion: z.string().trim().min(1),
    reason: z.string().trim().min(1),
    options: optionList,
  }).strict(),
  z.object({
    ...questionBase,
    type: z.literal("assertion"),
    answerType: z.literal("numerical"),
    assertion: z.string().trim().min(1),
    reason: z.string().trim().min(1),
    tolerance: z.number().finite().min(0).default(0),
  }).strict(),
]);

const matrixContent = z.object({
  leftTitle: z.string().optional(),
  rightTitle: z.string().optional(),
  left: z.array(z.string().trim().min(1)).min(1).max(26),
  right: z.array(z.string().trim().min(1)).min(1).max(26),
}).strict();

const matrixQuestion = z.discriminatedUnion("mode", [
  z.object({
    ...questionBase,
    type: z.literal("matrix"),
    mode: z.literal("interactive"),
    answerType: z.literal("multiple"),
    statement: z.string().trim().min(1),
    matrix: matrixContent,
  }).strict(),
  z.object({
    ...questionBase,
    type: z.literal("matrix"),
    mode: z.literal("legacy"),
    answerType: z.enum(["single", "multiple"]),
    statement: z.string().trim().min(1),
    options: optionList,
    matrix: matrixContent,
  }).strict(),
]);

const comprehensionQuestion = z.discriminatedUnion("answerType", [
  z.object({
    ...questionBase,
    type: z.literal("comprehension"),
    answerType: z.literal("single"),
    statement: z.string().trim().min(1),
    passage: z.string().trim().min(1).optional(),
    passageRef: z.string().trim().min(1).optional(),
    options: optionList,
  }).strict(),
  z.object({
    ...questionBase,
    type: z.literal("comprehension"),
    answerType: z.literal("multiple"),
    statement: z.string().trim().min(1),
    passage: z.string().trim().min(1).optional(),
    passageRef: z.string().trim().min(1).optional(),
    options: optionList,
  }).strict(),
  z.object({
    ...questionBase,
    type: z.literal("comprehension"),
    answerType: z.literal("numerical"),
    statement: z.string().trim().min(1),
    passage: z.string().trim().min(1).optional(),
    passageRef: z.string().trim().min(1).optional(),
    tolerance: z.number().finite().min(0).default(0),
  }).strict(),
]);

export const canonicalQuestionSchema = z.discriminatedUnion("type", [
  singleQuestion,
  multipleQuestion,
  numericalQuestion,
  diagramQuestion,
  assertionQuestion,
  matrixQuestion,
  comprehensionQuestion,
]);

export const answerKeyEntrySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("single"), answer: optionKeySchema }).strict(),
  z.object({ kind: z.literal("multiple"), answer: z.array(optionKeySchema).min(1) }).strict(),
  z.object({ kind: z.literal("numerical"), answer: z.number().finite() }).strict(),
  z.object({ kind: z.literal("matrix"), answer: z.array(z.array(optionKeySchema).min(1)).min(1) }).strict(),
]);

export const sourceProvenanceSchema = z.object({
  sourceFormat: z.enum(["manual", "json", "markdown", "csv", "docx", "pdf", "other"]),
  sourceFileName: z.string().optional(),
  sourcePage: z.number().int().positive().optional(),
  sourceQuestionLabel: z.string().optional(),
  importedAt: z.string().datetime().optional(),
}).strict();

export const visualAssetKindSchema = z.enum([
  "diagram", "graph", "table", "chemical-structure", "circuit", "geometry", "illustration",
]);

export const visualManifestSchema = z.object({
  manifestVersion: z.literal(1),
  assets: z.record(z.string(), z.object({
    file: z.string().trim().min(1),
    questionId: z.string().trim().min(1),
    kind: visualAssetKindSchema,
    alt: z.string().optional(),
    description: z.string().optional(),
    data: z.unknown().optional(),
  }).strict()),
}).strict();

export const canonicalPaperSchema = z.object({
  canonicalVersion: z.literal(1),
  metadata: paperMetadataSchema,
  configuration: z.object({
    defaultMarking: markingByKindSchema,
    navigation: z.object({
      freeSectionNavigation: z.boolean().default(true),
      revisitQuestions: z.boolean().default(true),
    }).strict().optional(),
  }).strict(),
  sections: z.array(z.object({
    id: z.string().trim().regex(/^[A-Za-z0-9_-]+$/),
    name: z.string().trim().min(1),
    subject: z.string().trim().min(1),
    marking: markingByKindSchema.optional(),
  }).strict()).min(1),
  questions: z.array(canonicalQuestionSchema).min(1),
  answerKey: z.record(z.string(), answerKeyEntrySchema).default({}),
  solutions: z.record(z.string(), z.string()).default({}),
  passages: z.record(z.string(), z.object({ text: z.string().trim().min(1) }).strict()).optional(),
  assets: z.record(z.string(), z.object({
    src: z.string().trim().min(1),
    alt: z.string().optional(),
  }).strict()).optional(),
  visualManifest: visualManifestSchema.optional(),
  provenance: z.record(z.string(), sourceProvenanceSchema).optional(),
}).strict().superRefine((paper, ctx) => {
  const sectionIds = new Set<string>();
  for (const [index, section] of paper.sections.entries()) {
    if (sectionIds.has(section.id)) {
      ctx.addIssue({ code: "custom", path: ["sections", index, "id"], message: "Duplicate section ID: " + section.id });
    }
    sectionIds.add(section.id);
  }

  const questionIds = new Set<string>();
  for (const [index, question] of paper.questions.entries()) {
    if (questionIds.has(question.id)) {
      ctx.addIssue({ code: "custom", path: ["questions", index, "id"], message: "Duplicate question ID: " + question.id });
    }
    questionIds.add(question.id);

    if (!sectionIds.has(question.sectionId)) {
      ctx.addIssue({ code: "custom", path: ["questions", index, "sectionId"], message: "Unknown section ID: " + question.sectionId });
    }

    if ("passageRef" in question && question.passageRef && !paper.passages?.[question.passageRef]) {
      ctx.addIssue({ code: "custom", path: ["questions", index, "passageRef"], message: "Unknown passage reference: " + question.passageRef });
    }

    if (question.type === "comprehension" && !question.passage && !question.passageRef) {
      ctx.addIssue({ code: "custom", path: ["questions", index], message: "Comprehension questions require inline passage text or a passage reference." });
    }

    if (question.type === "matrix" && question.mode === "interactive" &&
        (!question.marking || question.marking.partialPerCorrect <= 0)) {
      ctx.addIssue({ code: "custom", path: ["questions", index, "marking"], message: "Interactive matrix questions require positive question-level partial credit." });
    }

    if ("assetIds" in question && question.assetIds) {
      for (const assetId of question.assetIds) {
        if (!paper.assets?.[assetId]) {
          ctx.addIssue({ code: "custom", path: ["questions", index, "assetIds"], message: "Unknown asset reference: " + assetId });
        }
      }
    }
  }

  for (const [questionId, answerEntry] of Object.entries(paper.answerKey)) {
    const questionIndex = paper.questions.findIndex((question) => question.id === questionId);
    if (questionIndex < 0) {
      ctx.addIssue({ code: "custom", path: ["answerKey", questionId], message: "Answer key references an unknown question ID." });
      continue;
    }

    const question = paper.questions[questionIndex];
    const expectedKind = question.type === "matrix" && question.mode === "interactive"
      ? "matrix"
      : question.answerType;

    if (answerEntry.kind !== expectedKind) {
      ctx.addIssue({
        code: "custom",
        path: ["answerKey", questionId, "kind"],
        message: "Answer kind " + answerEntry.kind + " does not match question answer type " + expectedKind + ".",
      });
      continue;
    }

    if (answerEntry.kind === "single" || answerEntry.kind === "multiple") {
      const options = "options" in question ? question.options : [];
      const validKeys = new Set(options.map((_, index) => OPTION_KEYS[index]));
      const keys = answerEntry.kind === "single" ? [answerEntry.answer] : answerEntry.answer;
      for (const key of keys) {
        if (!validKeys.has(key)) {
          ctx.addIssue({ code: "custom", path: ["answerKey", questionId, "answer"], message: "Answer key " + key + " does not exist in the question's options." });
        }
      }
      if (answerEntry.kind === "multiple" && new Set(answerEntry.answer).size !== answerEntry.answer.length) {
        ctx.addIssue({ code: "custom", path: ["answerKey", questionId, "answer"], message: "Multiple-answer keys must be unique." });
      }
    }

    if (answerEntry.kind === "matrix" && question.type === "matrix" && question.mode === "interactive") {
      if (answerEntry.answer.length !== question.matrix.left.length) {
        ctx.addIssue({ code: "custom", path: ["answerKey", questionId, "answer"], message: "Matrix answer must contain one row for each left-side item." });
      }
      for (const [rowIndex, row] of answerEntry.answer.entries()) {
        if (new Set(row).size !== row.length) {
          ctx.addIssue({ code: "custom", path: ["answerKey", questionId, "answer", rowIndex], message: "A matrix row cannot repeat a right-side option." });
        }
        for (const key of row) {
          const rightIndex = OPTION_KEYS.indexOf(key);
          if (rightIndex < 0 || rightIndex >= question.matrix.right.length) {
            ctx.addIssue({ code: "custom", path: ["answerKey", questionId, "answer", rowIndex], message: "Matrix answer key " + key + " is outside the right-side list." });
          }
        }
      }
    }
  }

  for (const solutionId of Object.keys(paper.solutions)) {
    if (!questionIds.has(solutionId)) {
      ctx.addIssue({ code: "custom", path: ["solutions", solutionId], message: "Solution references an unknown question ID." });
    }
  }

  for (const provenanceId of Object.keys(paper.provenance ?? {})) {
    if (!questionIds.has(provenanceId)) {
      ctx.addIssue({ code: "custom", path: ["provenance", provenanceId], message: "Provenance references an unknown question ID." });
    }
  }
});

export type AnswerKind = z.infer<typeof answerKindSchema>;
export type MarkingScheme = z.infer<typeof markingSchemeSchema>;
export type CanonicalQuestion = z.infer<typeof canonicalQuestionSchema>;
export type AnswerKeyEntry = z.infer<typeof answerKeyEntrySchema>;
export type SourceProvenance = z.infer<typeof sourceProvenanceSchema>;
export type VisualManifest = z.infer<typeof visualManifestSchema>;
export type CanonicalPaper = z.infer<typeof canonicalPaperSchema>;

export function validateCanonicalPaper(input: unknown) {
  return canonicalPaperSchema.safeParse(input);
}
