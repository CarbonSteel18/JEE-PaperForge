# Target Schema Discovery

**Status:** Not yet audited.

The JEE Test Website repository is the source of truth. Phase 0 must inspect and record:
- Paper metadata fields and required values
- Section and question structures
- Supported question types and answer representations
- Marking configuration and partial-credit behavior
- Solution and explanation representation
- Image/asset references and validation rules
- Parser normalization, defaults, and rejection behavior

No exporter should be implemented until these findings are documented and tested against the target parser.
