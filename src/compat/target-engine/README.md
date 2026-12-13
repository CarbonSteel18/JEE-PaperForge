# Pinned target-engine compatibility snapshot

These files are copied from the public `CarbonSteel18/jee-test-app` repository at main commit:

`05d6cf23e06d6b959e52f82d3caa4b397230037a`

Source file blob revisions:

- `schemas/paper.schema.json` — `20e0b88bbeaa3a22028ceab16aed5e9fd74924fe`
- `js/paper-validator.js` — `c611fab54fad65a4793f3279bfc88a4808b5f838`
- `js/paper-engine.js` — `cd733ddb0498ad67beecc1b2edd0229505b4ebad`
- `js/scoring-engine.js` — `74720192594d18210221c7299f3f19817414c8dd`

Purpose:
- Run compatibility tests against the target application's actual validator and normalizer.
- Avoid relying solely on a separately reimplemented approximation of its rules.
- Make the source baseline reproducible and reviewable.

These are test-oracle snapshots, not the PaperForge production implementation. Do not edit them to make a test pass. If the target app changes, deliberately refresh the snapshots from a pinned target commit and review the diff.

The scripts are classic browser-global scripts. Tests load the validator before the engine so `globalThis.PaperValidator` exists when the engine initializes. The target app's browser runtime remains the ultimate acceptance authority.
