# PaperForge — Initial Architecture Notes

## Scope
PaperForge is an authoring and conversion tool. The JEE Test Website remains the test delivery and attempt engine.

## High-level pipeline
`Source file → Import adapter → Canonical model → Validation → Preview → Target exporter`

Each stage should be independently testable. Import adapters must preserve source information where practical and emit diagnostics for unsupported or ambiguous content.

## Compatibility boundary
The target JSON format must be derived from the existing JEE Test Website implementation, especially its parser/validator and scoring configuration. Do not invent or approximate that schema.

## Data handling
- Default to browser-local processing.
- Do not persist paper contents to a remote service in the initial version.
- Keep answer keys and solutions in the authoring workspace, with explicit controls over export.
- Do not include credentials or secrets in source control.

## Deferred decisions
- Exact canonical question model
- Supported source formats and parser libraries
- Asset import and path policy
- Whether any optional server-side storage is needed
- Authentication and deployment protection
