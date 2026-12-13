# Marking Resolution v1

## Goal

This domain layer resolves the exact marking scheme used by the target JEE Test Website before export. It is intentionally separate from UI rendering and from the future exporter.

## Precedence

For each question:
1. Use question-level marking if present.
2. Otherwise use the containing section's marking for the question's answer kind.
3. Otherwise use the paper's default marking for that answer kind.

A question-level override replaces the entire scheme. It is not field-merged with the section or paper defaults.

## Answer-kind mapping

- single, multiple and numerical questions use their explicit answerType.
- diagram, assertion and comprehension questions use their explicit answerType.
- interactive matrix questions resolve as multiple-answer questions.
- legacy matrix questions use their explicit single or multiple answerType.

## Output

resolvePaperMarking returns:
- a question-ID to fully resolved marking map;
- diagnostics for questions with no applicable marking scheme;
- the resolved maximum marks, or null when any question is missing a scheme;
- a valid flag.

Maximum marks are the sum of each question's resolved positive correct award. If metadata.totalMarks is declared, it is compared to that resolved maximum. A mismatch is a blocking diagnostic.

## Safety and correctness properties

- No source paper or canonical object is mutated.
- No partial merging across precedence levels occurs.
- Missing schemes are reported per question rather than silently defaulted.
- Interactive matrix questions are mapped to the multiple answer kind, while their question-level positive partial-credit requirement remains enforced by canonical validation.
- The pinned target-engine compatibility tests remain the authority for the downstream export contract.

## Tests

The marking suite covers paper defaults, section overrides, question overrides, whole-scheme replacement, matrix answer-kind mapping, missing schemes and declared-maximum mismatches.
