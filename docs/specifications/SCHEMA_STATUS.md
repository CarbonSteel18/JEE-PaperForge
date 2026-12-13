# Target Schema Discovery

**Status:** Phase 0 compatibility audit complete for the pinned JEE Test Website `main` baseline. CI verification passed.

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

PaperForge contains pinned copies of the target JSON Schema, runtime validator, normalizer and scoring engine under `src/compat/target-engine/`, with their upstream commit/blob revisions recorded in that directory. The copies are test oracles only; do not edit them to make tests pass.

A representative seven-question fixture covers all seven source question types. Compatibility tests cover normalization, marking precedence, numerical tolerance, matrices, passages, asset substitution, malformed input and rejection cases. Scoring tests exercise single, multiple, numerical and matrix scoring plus paper aggregation. A floating-point decimal-boundary behavior is explicitly captured rather than silently rounded.

**Latest CI:** GitHub Actions run #10 (`49096200496`) passed on commit `ea8c30c4c75c4fd302d14484df02352006c89f0b`:
- Type check: passed.
- Unit tests: 17/17 passed across 3 test files.
- Production build: passed.

The test fixture bug found in the preceding run was corrected. CI dependency installation also exposed an unavailable latest Rollup tarball; the Vite/Rollup toolchain was pinned to a compatible baseline so installs and builds are reproducible.

## Phase 0 completion boundary

The source audit, representative fixture, invalid-input coverage, parser compatibility tests, scoring compatibility tests, type check, unit tests and production build are complete for the pinned target `main` baseline.

The unmerged Phase 5B-1 branch in `jee-test-app` was not included in this audit. If that branch is later merged, PaperForge must deliberately re-audit and update its pinned compatibility snapshots against the new target commit.

**Limitations:** This is a source-level compatibility audit backed by automated tests. It does not claim browser, mobile, keyboard-only or assistive-technology acceptance. The target application remains the final runtime authority.
