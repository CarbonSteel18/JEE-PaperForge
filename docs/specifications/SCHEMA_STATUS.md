# Target Schema Discovery

**Status:** Source audit documented; representative compatibility fixture and pinned-parser tests added; CI execution pending.

**Audited target:** `CarbonSteel18/jee-test-app`, `main` at `05d6cf23e06d6b959e52f82d3caa4b397230037a`.

The detailed findings are recorded in [PHASE_0_TARGET_ENGINE_AUDIT.md](../audits/PHASE_0_TARGET_ENGINE_AUDIT.md).

## Verified findings

- Target format: `schemaVersion: 1`.
- Required top-level objects/arrays: `metadata`, `configuration`, `sections`, `questions`; optional top-level `passages` and `assets`.
- Runtime acceptance path: `PaperImport.readFile()` or hosted loader → `PaperEngine.parse()` → `PaperValidator.validate()` → normalized internal test model.
- Supported source question types: `single`, `multiple`, `numerical`, `diagram`, `assertion`, `matrix`, `comprehension`.
- Answer kinds: `single`, `multiple`, `numerical`.
- Marking precedence: question override → section override by answer kind → paper default by answer kind.
- Scoring, asset policy, navigation, local import behavior, normalization and known source/documentation mismatches are detailed in the Phase 0 audit.

## Compatibility harness

PaperForge now contains pinned copies of the target JSON Schema, runtime validator and normalizer under `src/compat/target-engine/`, with their upstream commit/blob revisions recorded in that directory. The copies are test oracles only; do not edit them to make tests pass.

A representative seven-question fixture and Vitest suites cover all seven source question types, normalized answer representations, marking precedence, numerical tolerance, matrix normalization, shared passages, asset substitution, total-mark rejection, unsupported schema versions, single/multiple/matrix scoring, numerical tolerance scoring and aggregate results. The target scoring engine is also pinned as a test oracle. The initial suite passed in CI (13/13 tests, type check and production build) at commit `cb0013dd78d18d7495c49f2ecea78b4f157dcbfd`. Four additional validator rejection tests were committed afterward and await a fresh CI run. A floating-point decimal-boundary behavior is explicitly captured in a test.

## Remaining gates before exporter implementation

1. Run CI and fix any compatibility-harness issues without modifying the pinned oracle snapshots.
2. Expand invalid fixtures for duplicate IDs, invalid answer keys, malformed matrix rows, missing passage/asset references and invalid marking schemes.
3. Add scoring compatibility tests against the actual target scoring engine, not only parser acceptance.
4. Review the unmerged Phase 5B-1 target branch separately. The audited baseline above is the current `main` branch and does not include those pending changes.

**Rule:** Do not implement the exporter until the compatibility fixtures and parser verification gates are complete. The audit is static source inspection; it does not claim browser, mobile or assistive-technology acceptance.
