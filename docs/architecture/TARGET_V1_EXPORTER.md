# Target schemaVersion 1 exporter

## Contract

The exporter converts a structurally valid canonical document into the JEE Test Website source JSON format. It does not export the target engine's normalized runtime model.

The exporter is intentionally strict:
- every question must have an answer-key entry;
- every question must resolve a complete marking scheme;
- a declared totalMarks value must match the resolved maximum;
- malformed canonical input blocks export;
- no question text, answer key or solution is silently rewritten.

## Mapping

- canonicalVersion is omitted; target schemaVersion is set to 1.
- metadata.totalQuestions is derived from the question array.
- metadata.totalMarks is derived from the resolved positive correct marks.
- section questionCount is derived from section references.
- canonical answerKey entries are merged into the target question's source answer field.
- interactive matrix answers are placed in matrix.answer; legacy matrix answers remain at question.answer.\n- every question receives its fully resolved marking scheme at question level, materializing question/section/paper inheritance for stable target behavior; this also satisfies the target validator’s positive question-level matrix partial-credit requirement.
- canonical solutions are merged into the target question's solution property.
- canonical assetIds become the target question assets list.
- shared passages and top-level asset records are preserved.
- provenance, canonical-only mode fields and authoring maps are omitted.

Simple single/multiple/numerical questions omit answerType where the target engine infers it from type. Composite types retain explicit answerType.

## Validation pipeline

exportTargetV1 performs:
1. Zod canonical-model validation.
2. Target marking resolution and maximum-mark consistency checks.
3. Completeness checks for answer-key entries.
4. Target JSON construction.

The exported object is then tested against the pinned target PaperEngine parser in the compatibility test suite. The pinned snapshots remain test oracles only.

## Output

exportTargetV1 returns either a target paper object or blocking diagnostics. serializeTargetV1 returns pretty-printed JSON only when export succeeds.

The exporter does not write files, upload content or persist paper data remotely. File download and source-format adapters are separate future UI/workflow work.
