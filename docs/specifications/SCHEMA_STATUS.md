# Target Schema Discovery

**Status:** Phase 0 source audit documented; compatibility fixtures and runtime verification remain pending.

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

## Remaining gates before exporter implementation

1. Add representative valid and invalid compatibility fixtures to PaperForge.
2. Add tests for answer representations, marking precedence, totals, matrix constraints, passages and assets.
3. Run the actual target parser in an isolated compatibility harness; do not rely only on a reimplementation of its rules.
4. Review the unmerged Phase 5B-1 target branch separately. The audited baseline above is the current `main` branch and does not include those pending changes.

**Rule:** Do not implement the exporter until the compatibility fixtures and parser verification gates are complete. The audit is static source inspection; it does not claim browser, mobile or assistive-technology acceptance.
