# PaperForge Canonical Model v1

## Purpose

The canonical model is PaperForge's internal authoring representation. It is intentionally distinct from the JEE Test Website schemaVersion 1 JSON.

The model is designed to:
- represent all seven target question types without flattening their meaning;
- keep answer keys and worked solutions separate from student-facing question content;
- retain source provenance for imported questions;
- allow incomplete drafts while authoring;
- validate IDs and cross-references before export.

The target exporter will later combine the canonical question, answer-key entry and solution into the target engine's required source representation.

## Core document

A canonical document contains:
- canonicalVersion: 1;
- paper metadata and marking/navigation configuration;
- ordered sections and questions;
- a separate answerKey map keyed by question ID;
- a separate solutions map keyed by question ID;
- optional shared passages, named assets and per-question provenance.

totalQuestions is derived from the question array. totalMarks may be supplied as a draft expectation; the later marking resolver/exporter must verify it against the target engine's resolved positive marks.

## Question representation

Every question has a stable id, sectionId, source type, and explicit answerType. The explicit answer type is retained even where the target JSON infers it from type; this removes ambiguity inside PaperForge.

Supported source types:
- single, multiple, numerical;
- diagram with single, multiple or numerical answer behavior;
- assertion with separate assertion and reason content;
- matrix with an explicit interactive or legacy mode;
- comprehension with inline passage text or a reference to a shared passage.

Interactive matrix answers are stored as kind: "matrix" in the separate answer-key map. The matrix prompt itself contains only the two lists and their labels. Legacy matrix questions retain their legacy option-based answer kind.

## Answer key and solutions

answerKey[questionId] is a discriminated record:
- single: one option letter;
- multiple: one or more option letters;
- numerical: one finite number;
- matrix: one array of right-side option letters per left-side row.

solutions[questionId] stores the worked explanation separately. An incomplete answer key is allowed while drafting, but any present entry must match its question and valid options. Unknown question references are rejected.

This structure makes it possible for the UI and exporter to offer explicit student-paper and answer-key/solution outputs without storing hidden answers inside prompt records.

## Provenance

provenance[questionId] can retain the source format, filename, page, source question label and import timestamp. Provenance is internal metadata and is not emitted into the target paper JSON unless a future target contract explicitly supports it.

## Validation boundary

src/domain/paper.ts exports the Zod schemas, inferred TypeScript types and validateCanonicalPaper(). Validation checks:
- required structure and supported question variants;
- unique section and question IDs;
- valid section and passage references;
- answer-key and solution references to existing questions;
- answer-kind agreement and option-key bounds;
- interactive matrix row count and right-side key bounds.

Structural validation deliberately does not require question-level marking for interactive matrices or resolve marking precedence. Marking may be inherited from paper defaults, section overrides or question overrides. The Phase 2 marking resolver is responsible for resolving that precedence and validating that the effective scheme is compatible with the pinned target scoring engine.

Drafts may omit answer-key entries and solutions. This validator does not calculate maximum marks; that belongs to the marking resolver/exporter and must be tested against the pinned target scoring engine before export is implemented.

## Compatibility rule

Do not edit the pinned target-engine snapshots to satisfy canonical-model tests. The canonical model is an authoring abstraction; the target engine remains the acceptance authority for exported schemaVersion 1 files.
