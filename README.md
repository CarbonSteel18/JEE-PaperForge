# JEE PaperForge

A private, browser-based workspace for converting exam-paper drafts into JSON accepted by the JEE Test Website.

PaperForge uses a versioned canonical authoring format, validates question and marking data, keeps answer keys and worked solutions separate while drafting, and exports the target application's schemaVersion 1 format.

## Current capabilities

- Paste a PaperForge canonical JSON draft or import a local .json file.
- Load a built-in sample paper to test the workflow.
- Validate all seven target question types, including interactive and legacy matrix questions.
- Validate section, passage, asset, answer-key and solution references.
- Resolve marking using question override → section override → paper default.
- Calculate maximum marks and reject mismatched declared totals.
- Export target schemaVersion 1 JSON only when all questions have answer keys and marking is complete.
- Test exported output against a pinned copy of the actual JEE Test Website parser.
- Download the result locally; no server upload or remote paper storage is used.

The current source adapter accepts PaperForge canonical JSON. Other formats such as Markdown, CSV, DOCX and PDF are future work.

## Claude authoring workflow

Use the reusable guide at [docs/guides/CLAUDE_OUTPUT_GUIDE.md](docs/guides/CLAUDE_OUTPUT_GUIDE.md) to ask Claude for a canonical JSON draft.

1. Generate the draft using canonicalVersion 1.
2. Review question wording, calculations, answer keys and solutions.
3. Paste or upload the JSON in PaperForge.
4. Resolve validation diagnostics.
5. Download the target schemaVersion 1 JSON.
6. Import the exported file into the JEE Test Website and inspect its preview.

PaperForge validates structure and compatibility; it does not prove the mathematical correctness of answers. Human review remains necessary.

## Compatibility baseline

The target contract is audited against:

- Repository: CarbonSteel18/jee-test-app
- Branch: main
- Pinned commit: 05d6cf23e06d6b959e52f82d3caa4b397230037a
- Target format: schemaVersion 1

The pinned validator, normalizer and scoring engine snapshots are test oracles only. They must not be edited to make tests pass. If the target application's main branch changes, deliberately re-audit and refresh the snapshots.

See:
- [Phase 0 target-engine audit](docs/audits/PHASE_0_TARGET_ENGINE_AUDIT.md)
- [Canonical model](docs/architecture/CANONICAL_MODEL.md)
- [Marking resolution](docs/architecture/MARKING_RESOLUTION.md)
- [Target exporter](docs/architecture/TARGET_V1_EXPORTER.md)

## Technology

- React 19 + TypeScript + Vite
- Zod 4 for runtime validation
- Vitest + jsdom for unit and compatibility tests

## Local development

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Quality checks:

```bash
npm run typecheck
npm test
npm run build
```

## Privacy and security

- Paper content is processed locally in the browser.
- No backend, database, account system or remote paper persistence is currently used.
- Local JSON import is limited to 5 MiB.
- Do not commit secrets, credentials, private answer keys or source exam files to Git.
- The GitHub repository is private, but repository privacy does not automatically protect a Vercel deployment. Verify deployment access controls before uploading confidential content.

## Roadmap

- [x] Repository scaffold and CI
- [x] Phase 0: audit and pin target schema, parser, normalizer and scorer
- [x] Phase 1: canonical model and cross-reference validation
- [x] Phase 2: marking resolution and maximum-mark checks
- [x] Phase 3: schemaVersion 1 exporter verified against the pinned target parser
- [x] Phase 4: local canonical JSON import adapter and Claude output guide
- [x] Phase 5: local import, validation, preview and download workspace
- [ ] Phase 6: ZIP bundle import, visual manifest validation and target-compatible asset resolution (implementation in progress on feature branch)
- [ ] Add PDF/DOCX and scanned-paper source adapters feeding the same canonical pipeline
- [ ] Add Markdown and CSV import adapters
- [ ] Add question editing and marking presets
- [ ] Add browser-level/mobile accessibility acceptance tests
- [ ] Review and merge the stacked draft pull requests in dependency order
- [ ] Verify Vercel deployment protection and deployment status before any hosted use
