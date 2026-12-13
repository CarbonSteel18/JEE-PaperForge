# Phase 0 — JEE Test Website Target-Engine Audit

**Status:** Phase 0 complete for the pinned target `main` baseline. GitHub Actions run #22 (`49096911196`) passed 17/17 tests, type checking and production build on the finalized Phase 0 branch head `7075836961547526e48e09db81388fadc584724a`.  
**Audited repository:** `CarbonSteel18/jee-test-app`  
**Audited ref:** `main`  
**Audited commit:** `05d6cf23e06d6b959e52f82d3caa4b397230037a` (includes Phase 5A local import; does not include the unmerged Phase 5B-1 remediation branch).  
**Audit scope:** Structural paper schema, runtime validation, normalization, scoring, rendering, navigation, local import, and asset handling.  
**Change boundary:** This audit made no changes to `jee-test-app`, its branches, or its deployments.

## 1. Executive finding

PaperForge must target **schemaVersion 1** and must treat the JEE Test Website's runtime pipeline—not the JSON Schema file alone—as the acceptance authority.

The production application loads scripts in this order:

1. `js/paper-validator.js`
2. `js/paper-import.js`
3. `js/paper-engine.js`
4. `js/question-renderer.js`
5. `js/navigation-policy.js`
6. `js/scoring-engine.js`
7. `js/app.js`

Hosted papers are fetched from `tests/<filename>.json`, then passed to `PaperEngine.parse()`. Local JSON files use `PaperImport.readFile()`, which reaches the same `PaperEngine.parse()` pipeline. `PaperEngine.parse()` calls `PaperValidator.validate()` before normalization.

The separate `schemas/paper.schema.json` is useful as a structural reference, but the application does not load a JSON Schema validation library at runtime. The JavaScript validator contains the operative semantic rules and must be mirrored by PaperForge.

## 2. Source evidence and pinned file revisions

All paths below refer to the audited `jee-test-app` main commit above.

| File | Blob SHA | Responsibility |
|---|---|---|
| `schemas/paper.schema.json` | `20e0b88bbeaa3a22028ceab16aed5e9fd74924fe` | Structural JSON Schema draft 2020-12 |
| `js/paper-validator.js` | `c611fab54fad65a4793f3279bfc88a4808b5f838` | Runtime semantic validation and asset policy |
| `js/paper-engine.js` | `cd733ddb0498ad67beecc1b2edd0229505b4ebad` | Validation gate and normalization |
| `js/scoring-engine.js` | `74720192594d18210221c7299f3f19817414c8dd` | Pure scoring and result aggregation |
| `js/paper-import.js` | `725784354569aecc6fde80fc159717f70a67c6a7` | Local file limits, JSON parsing and preflight |
| `js/scoring-engine.js` | `74720192594d18210221c7299f3f19817414c8dd` | Pure scoring and result aggregation |
| `js/question-renderer.js` | `8ddece96c25a723856a6bc0d34e9e5ad439357b1` | Question HTML and answer controls |
| `js/navigation-policy.js` | `0d1407d7fb6346311b783012f5276170ae06d930` | Navigation restrictions |
| `js/app.js` | `80c423f9c23a9d0f97a7069ceb01599a31c9c708` | Loading, lifecycle, UI state and result review |
| `index.html` | `c53ada5fce459716f677c230ed7de4eaad899155` | Script loading order and legacy sample shell |

Pinned source links:
- [Paper JSON Schema](https://github.com/CarbonSteel18/jee-test-app/blob/05d6cf23e06d6b959e52f82d3caa4b397230037a/schemas/paper.schema.json)
- [Runtime validator](https://github.com/CarbonSteel18/jee-test-app/blob/05d6cf23e06d6b959e52f82d3caa4b397230037a/js/paper-validator.js)
- [Paper engine](https://github.com/CarbonSteel18/jee-test-app/blob/05d6cf23e06d6b959e52f82d3caa4b397230037a/js/paper-engine.js)
- [Scoring engine](https://github.com/CarbonSteel18/jee-test-app/blob/05d6cf23e06d6b959e52f82d3caa4b397230037a/js/scoring-engine.js)
- [Technical specification](https://github.com/CarbonSteel18/jee-test-app/blob/05d6cf23e06d6b959e52f82d3caa4b397230037a/docs/TECHNICAL_SPEC.md)

## 3. Top-level paper structure

Required top-level properties:

- `schemaVersion`: exactly integer `1`.
- `metadata`: paper identity, exam/category, language, duration and declared totals.
- `configuration`: required `defaultMarking`, with optional navigation settings.
- `sections`: non-empty ordered array.
- `questions`: non-empty array.

Optional top-level properties:

- `passages`: object keyed by passage ID; each entry has non-empty `text`.
- `assets`: object keyed by asset ID; each entry has `src` and optional `alt`.

### 3.1 Metadata

Required runtime values:

| Field | Runtime rule |
|---|---|
| `title` | Non-empty string |
| `exam` | Non-empty string |
| `category` | One of `JEE Main`, `JEE Advanced`, `BITSAT`, `Custom` |
| `language` | Non-empty string |
| `durationMinutes` | Positive integer |
| `totalMarks` | Finite number greater than zero |
| `totalQuestions` | Positive integer |

Optional fields: `year` (null or integer 1900–2200), `session`, `paperNumber`, `created`, and `source` (with the types described in the validator/schema).

Runtime validation checks that `totalQuestions` equals the actual question array length and `totalMarks` equals the sum of each question's resolved positive `correct` award. It does not include possible negative penalties in the maximum.

### 3.2 Sections

Each section requires:

- `id`: unique non-empty identifier.
- `name`: non-empty string.
- `subject`: non-empty string.
- `questionCount`: non-negative integer equal to the number of questions referencing the section.
- Optional `marking`: object keyed by answer kind (`single`, `multiple`, `numerical`).

Questions refer to sections using `section: "<section-id>"`. The normalizer groups questions into the declared section order while preserving their relative order within each section.

## 4. Question types and answer representations

The validator recognizes seven `type` values. The separate `answerType` selects the answer mechanism for composite/content types.

| `type` | `answerType` / answer | Runtime behavior |
|---|---|---|
| `single` | `single`; `answer: "A"` | One option key; normalized to a zero-based option index |
| `multiple` | `multiple`; `answer: ["A","C"]` | Unique option-key array; normalized to sorted zero-based indexes |
| `numerical` | `numerical`; finite numeric `answer` | Numeric response; optional absolute tolerance |
| `diagram` | `single`, `multiple`, or `numerical` | Content/asset feature; answer mechanism comes from `answerType` |
| `assertion` | Usually `single`; separate `assertion` and `reason` strings | Structured assertion/reason display plus answer mechanism |
| `matrix` | Interactive mode requires `multiple` and nested `matrix.answer` | Real matching controls and row-wise selected indexes |
| `comprehension` | Usually `single` or `multiple`; `passage` or `passageRef` | Passage is displayed separately from the question statement |

General rules:

- Option keys are uppercase letters A–Z and must point to existing options.
- Option arrays must contain at least two non-empty strings for option-based questions.
- Multiple-answer keys must be unique.
- Numerical answers must be finite numbers; options are forbidden; tolerance, when present, must be finite and non-negative. Omitted tolerance normalizes to zero.
- Non-assertion questions require a non-empty `statement`.
- Assertion questions require non-empty `assertion` and `reason`; the renderer presents them separately.
- Comprehension requires inline non-empty `passage` or a valid `passageRef` into top-level `passages`.
- Diagram questions are not a distinct scoring type; they use `answerType` and the regular answer representation.
- Interactive matrix sides are limited to 26 entries. Every left row must have at least one valid, unique right-side key in `matrix.answer`. Interactive matrix questions cannot also define top-level `options` or `answer`.
- A matrix without `matrix.answer` can use the legacy matrix-table-plus-options path. PaperForge should use the interactive representation when actual matching behavior is intended.

### 4.1 Normalized internal representation

The engine converts the source question types into the legacy runner's internal types:

- `single` and other single-answer questions → `mcq`.
- `multiple` → `multi`.
- `numerical` → `integer`.
- Interactive `matrix` → `matrix`.

It retains `sourceType`, normalized answer data, `mk` (resolved marking), `tol`, chapter, assertion/reason, passage, and matrix display data. The exporter must emit the **source schema**, never this internal normalized structure.

## 5. Marking configuration and precedence

Answer kinds are exactly `single`, `multiple`, and `numerical`.

Each marking scheme requires:

- `correct`: finite number greater than zero.
- `wrong`: finite number less than or equal to zero.
- Optional `wrongMode`: `flat` or `perOption`; default is `perOption`.
- Optional `partialPerCorrect`: finite number greater than or equal to zero; default is zero.

Resolution order is:

1. Whole-question `question.marking`, if present.
2. `section.marking[answerKind]`, if present.
3. `configuration.defaultMarking[answerKind]`.

A question-level override replaces the entire marking object; it is not merged field-by-field with the section or paper default. Therefore, a question override must contain both `correct` and `wrong`.

### 5.1 Single-answer scoring

- Exact option-index match: `correct`.
- Any other non-empty response: `wrong`.
- Blank response: zero and unattempted.

### 5.2 Multiple-select scoring

Let:
- (C) = number of correctly selected options.
- (W) = number of incorrectly selected options.
- (p) = `partialPerCorrect`.
- (w) = non-positive `wrong` value.

Rules:
- Exact set match earns `correct`.
- Otherwise partial award is `min(correct, p × C)`.
- Penalty is zero if (W=0); otherwise it is (w) once for `flat`, or (w × W) for `perOption`.
- Final non-exact score is partial award plus penalty.
- The score is not floored at zero; negative scores are possible.
- Scores are rounded to 10 decimal places for floating-point stability.
- Blank response earns zero and is unattempted.

### 5.3 Interactive matrix scoring

- Response is an array of selected right-side indexes for each left-side row.
- Duplicate selections are deduplicated before evaluation.
- An exact complete match earns `correct`.
- Otherwise, each correct selected pair contributes `partialPerCorrect`, capped at `correct`.
- Incorrect selected pairs incur the configured flat or per-option penalty.
- A matrix with no selected pairs is unattempted.
- Validator requires a positive question-level `marking.partialPerCorrect` for interactive matrix questions.

### 5.4 Numerical scoring

- Response accepts a numeric value or a numeric string matching the engine's decimal/exponent syntax.
- Correct when `abs(response - answer) <= tolerance` (inclusive boundary).
- Otherwise wrong penalty applies.
- Empty response is unattempted; a non-empty invalid numeric string is wrong.

### 5.5 Result aggregation

The scorer returns total and maximum marks, per-section results, per-subject results, per-question review records, and counts for correct, partial, wrong, unattempted and attempted. Subject rows are grouped by subject and sorted by subject name. Per-question review records include the response, correct answer and solution.

## 6. Assets and rich content

Top-level `assets` is an object:

```json
{
  "assets": {
    "diagram-1": {
      "src": "assets/diagrams/diagram-1.png",
      "alt": "Circuit diagram"
    }
  }
}
```

Question rich text refers to an asset using a literal placeholder such as `{{diagram-1}}` in `statement`, `options`, `solution`, passage text, assertion or reason. The engine substitutes placeholders with image markup and sanitizes the resulting rich text. Question-level `assets`, when present, is validated as an array of asset IDs, but the current normalizer does not use that list to insert images; placeholders plus the top-level asset map drive rendering.

Current accepted asset source classes in `PaperValidator.safeAssetSource`:

- HTTPS URL, with credentials disallowed and obvious localhost/private IP/local-only suffixes blocked.
- Website-root-relative `assets/...` path (including `./assets/...` or `/assets/...`) without `..` path segments.
- Base64 raster data URL for PNG, JPEG, GIF or WebP.
- Restricted SVG data URL, after a narrow tag/attribute/content check.

**Important implementation limit:** the main-branch validator's `safeAssetSource` checks the syntax/policy of an `assets/` path but does not verify that the referenced file exists in the deployed website. The technical specification describes existing hosted assets, but existence checking is not present in this validator function. PaperForge should independently check bundled/hosted asset availability where possible and report unresolved paths; it must not claim that the target runtime guarantees existence.

The client-side HTTPS filter cannot resolve DNS and therefore cannot detect a public-looking hostname that resolves to a private address. This is explicitly a documented limitation.

## 7. Loading and local-import behavior

- No `?t=` query parameter: built-in sample paper is used.
- With `?t=<filename>.json`: filename must match the restricted alphanumeric/underscore/hyphen pattern; app fetches `tests/<filename>`.
- Missing, malformed or invalid requested papers show a blocking error. The app does not silently fall back to the sample.
- Local import accepts `.json` files only.
- Maximum local file size is 5 MiB; file-size checks occur before JSON parsing.
- Import uses FileReader, parses JSON, then calls the same `PaperEngine.parse()` used by hosted papers.
- Local import is browser-local and ephemeral; it is not uploaded or written to the repository and is discarded on reload.
- Preview includes paper title, section counts/maximum marks, total question count/maximum marks, duration, marking and warnings.

## 8. Navigation behavior

- `freeSectionNavigation: false` blocks direct cross-section navigation except sequential progression.
- `revisitQuestions: false` prevents backward navigation and reopening visited questions.
- When omitted, both options default to permissive navigation in the normalizer.
- The navigation policy is independent of scoring.

## 9. Confirmed gaps, caveats and compatibility risks

These are findings from static inspection, not claims that a runtime exploit or user-visible failure was reproduced.

1. **JSON Schema is not the runtime gate.** The app script chain loads the JavaScript validator/engine; no JSON Schema validator is loaded by `index.html`. PaperForge needs to match runtime semantics.
2. **Schema/validator are intentionally layered but not identical.** JSON Schema has broad `additionalProperties` allowances and generic `answer`; the JS validator adds important semantic checks.
3. **Top-level passages are canonical.** The structural schema also contains a question-level `passages` property, but the runtime validator/normalizer reads `paper.passages`. Do not emit question-level `passages`.
4. **Question-level asset list is not the rendering mechanism.** The validator checks `question.assets` IDs, but the normalizer substitutes `{{asset-id}}` placeholders in content fields.
5. **Asset path existence is not checked by the main-branch asset policy.** A syntactically accepted `assets/...` path can still point to a missing file.
6. **Question override replaces the whole marking scheme.** Partial overrides are not merged.
7. **Interactive matrix requires question-level partial credit.** A positive section or paper default alone does not satisfy the validator's explicit matrix check.
8. **Scoring permits negative multi-select/matrix totals.** PaperForge must not clamp scores to zero unless a future target schema explicitly changes this behavior.
9. **Documentation drift exists in the target repository.** `docs/TECHNICAL_SPEC.md` contains an old “supplied files” section claiming the separate validator was not supplied and describing a legacy mismatch. That section does not reflect the current main-branch files and must not override inspected source.
10. **Main-branch asset policy has no existence/DNS resolution guarantee.** Keep this distinction visible in PaperForge validation diagnostics.
11. **This audit is static.** No browser, assistive-technology, or mobile acceptance test was executed as part of this document. The target repository's own test plan records outstanding browser-level integration and accessibility checks.

## 10. PaperForge implementation contract

Before implementing an exporter, PaperForge must:

- Define a typed canonical model that can represent every source question type without flattening or losing semantics.
- Preserve original question text, options, answer keys, solutions, asset references, section order and metadata.
- Resolve marking precedence in one place and validate the complete resolved scheme.
- Export schemaVersion 1 using source representations (option letters, numeric answers, matrix letter arrays), not normalized UI indexes.
- Validate exported JSON through a port of the target runtime rules and, in later integration tests, against the actual `PaperEngine.parse()`.
- Never silently alter answer keys or wording. Ambiguities must become diagnostics requiring human resolution.
- Keep student-facing question content separate from answer keys and solutions in the authoring UI/export controls.
- Keep conversion browser-local by default; no remote upload is required for ordinary conversion.

## 11. Phase 0 exit checklist

- [x] Pin the target repository main commit.
- [x] Identify schemaVersion and required top-level structure.
- [x] Inspect structural schema and runtime validator.
- [x] Inspect parser/normalizer and normalized internal model.
- [x] Inspect scoring rules and aggregate output.
- [x] Inspect supported question types and answer representations.
- [x] Inspect asset substitution and source policy.
- [x] Inspect hosted loading and local-import behavior.
- [x] Record navigation rules and known compatibility gaps.
- [x] Add a representative seven-type fixture and tests against the pinned target parser.
- [x] Add pinned target scoring-engine tests for single, multiple, numerical, matrix and aggregation behavior.
- [x] Execute the initial parser/scoring compatibility suite in CI: 13/13 tests passed at `cb0013dd78d18d7495c49f2ecea78b4f157dcbfd`.
- [x] Re-run CI after the invalid-case test expansion: run #22 passed 17/17 tests, type checking and production build.
- [ ] Review the unmerged Phase 5B-1 target branch separately before adopting any future target baseline.

**Phase 0 status:** Complete for the pinned `jee-test-app` main baseline. The PaperForge branch contains the source audit, pinned parser/scorer snapshots, representative seven-type fixture, invalid-input coverage and scoring compatibility tests. CI run #22 passed type checking, all 17 tests and the production build. A decimal tolerance edge case is captured: the target uses an inclusive comparison, but binary floating-point representation can make the apparent decimal boundary fail (2.6 − 2.5 > 0.1). The unmerged Phase 5B-1 target branch was not audited; if it is merged later, re-audit and deliberately refresh the snapshots before changing the compatibility baseline.
