# Visual Content Specification — Draft v1

**Status:** Agreed authoring contract; ZIP bundle importer implemented on the Phase 6 feature branch, pending CI and end-to-end verification.
**Target:** JEE Test Website `schemaVersion: 1`
**PaperForge implementation branch:** `phase-6/zip-bundle-import`

## 1. Purpose

PaperForge must preserve the complete educational content of a paper when converting an authoring source into the JEE Test Website JSON format. Content includes prose, mathematical notation, tables, graphs, diagrams, chemical structures, circuit drawings and other illustrations.

The target engine is the rendering authority. A visual that can be represented semantically in an intermediate source may still need to be emitted as an image asset because the target engine has no native structured renderer for it.

This specification separates:

1. **Authoring representation** — the machine-readable source Claude or another authoring tool supplies.
2. **Canonical representation** — PaperForge's normalized internal paper plus resolved visual assets and provenance.
3. **Target representation** — schemaVersion 1 JSON accepted by the JEE Test Website.

The authoring representation must never be mistaken for target JSON.

## 2. Verified target-engine capabilities

Audited against `CarbonSteel18/jee-test-app` commit `05d6cf23e06d6b959e52f82d3caa4b397230037a`.

| Content | Target representation | Verified behavior / limitation |
|---|---|---|
| Plain text | Strings in question fields | Rendered as sanitized rich text |
| Mathematics | Inline dollar-delimited KaTeX expressions | KaTeX auto-render is invoked on question content |
| Tables | Basic HTML `table` markup inside rich text | Table elements are allowed; arbitrary attributes/styles are removed |
| Matrix-match | Structured `matrix` object | Dedicated interactive matrix renderer |
| Diagrams / illustrations | Top-level `assets` map + `{{asset-id}}` placeholder | Asset is substituted as an `img` element |
| Graphs | SVG or raster image asset | No native graph/chart data renderer |
| Chemical structures | SVG or raster image asset | No native chemistry-structure renderer |
| Circuit / geometry figures | SVG or raster image asset | No native component-level diagram renderer |

### 2.1 Supported target asset sources

The pinned target validator accepts:

- HTTPS URLs, subject to its browser-side URL policy.
- Website-root-relative `assets/...` paths (but it does not verify that the file exists on the deployed site).
- Base64 data URLs for PNG, JPEG, GIF and WebP.
- Restricted SVG data URLs.

For portable exported JSON, PaperForge should prefer **self-contained base64 data URLs**. This avoids relying on a separately deployed asset directory or an external host.

### 2.2 Restricted SVG profile

The target validator allows only these SVG elements:

`svg`, `g`, `polygon`, `polyline`, `line`, `rect`, `circle`, `ellipse`, `path`, `text`, and `tspan`.

It rejects script-like or externally linked content, including `script`, `foreignObject`, `iframe`, `object`, `embed`, `style`, `a`, `image`, `use`, animation elements, event-handler attributes, href attributes, CSS `url()`, imports, entities and doctypes.

Therefore SVG output must be self-contained and use explicit geometry, text and presentation attributes. Do not assume arbitrary SVG exported by a drawing program will pass. PaperForge must validate and, where safe and feasible, sanitize SVG before export.

### 2.3 Rich-text allowlist

The target renderer's sanitizer allows a limited set of HTML elements: basic emphasis and paragraph/list elements, `sub`, `sup`, `br`, `div`, `span`, basic table elements, and `img`. It strips unsupported elements and most attributes. Do not depend on CSS, scripts, embedded SVG markup inside question text, custom fonts, or arbitrary HTML.

For tables, use a simple semantic structure with `table`, `thead`, `tbody`, `tr`, `th`, and `td`. Avoid merged cells and styling-dependent layouts unless the target renderer is deliberately extended later.

## 3. Proposed Claude authoring bundle

The recommended interchange unit is a ZIP bundle containing a canonical paper document, a visual manifest, and separate asset files:

```text
paperforge-bundle/
├── paper.json
├── visual-manifest.json
└── assets/
    ├── PHY_Q03_FIG01.svg
    ├── MAT_Q07_GRAPH01.svg
    └── CHE_Q11_STRUCTURE01.svg
```

The Phase 6 branch now includes a browser-local ZIP importer for this bundle layout. PDF, DOCX and scanned-paper source adapters remain separate future work.

### 3.1 paper.json

- Uses the existing PaperForge canonical paper model.
- Every question uses stable IDs.
- Visual references use stable asset IDs, not copied image descriptions in place of the image.
- The canonical `assets` map records each asset's relative bundle path in `src` and a concise `alt` value.
- Example: `"PHY_Q03_FIG01": { "src": "assets/PHY_Q03_FIG01.svg", "alt": "Block on a rough inclined plane" }`.
- The question statement includes `{{PHY_Q03_FIG01}}` exactly where the visual should appear.
- A question's `assetIds` list should enumerate the assets it uses.

The package importer must resolve relative bundle paths, check that each file exists, validate its declared media type and size, then replace the path with an appropriate data URL before target export. A relative bundle path must never leak into a supposedly portable export unless the user explicitly chooses a separately packaged hosted-asset deployment.

### 3.2 visual-manifest.json

The manifest preserves semantics that the target renderer cannot consume directly. Proposed shape:

```json
{
  "manifestVersion": 1,
  "assets": {
    "MAT_Q07_GRAPH01": {
      "file": "assets/MAT_Q07_GRAPH01.svg",
      "questionId": "MAT-007",
      "kind": "graph",
      "alt": "Position-time graph with two straight-line segments",
      "description": "The graph plots position against time. Segment AB has positive slope; segment BC is horizontal.",
      "data": {
        "xAxis": { "label": "Time (s)", "unit": "s" },
        "yAxis": { "label": "Position (m)", "unit": "m" },
        "points": [[0, 0], [4, 8], [8, 8]]
      }
    }
  }
}
```

Manifest `kind` values should include at least `diagram`, `graph`, `table`, `chemical-structure`, `circuit`, `geometry`, and `illustration`. The `data` object is optional and kind-specific. It is retained for validation, review and future tooling; it is not emitted as a target-native graph or diagram object.

The manifest is not trusted input. PaperForge must validate IDs, paths, question references, JSON size/depth and supported kind values. It must report missing files, duplicate IDs, unreferenced assets and references to unknown questions.

## 4. Content authoring rules

### 4.1 Text and mathematical notation

- Preserve the original wording, symbols, units, subscripts, superscripts and punctuation.
- Use the target's supported inline math delimiters: `$...$`.
- Do not replace a mathematical expression with a screenshot when text/LaTeX is sufficient.
- Do not silently simplify, recalculate or rewrite a question during conversion.
- Preserve line breaks and paragraph boundaries where meaningful.

### 4.2 Tables

- Represent ordinary data tables as semantic HTML table markup in the relevant text field.
- Keep each row and cell in the correct order.
- Use `th` for header cells and `td` for data cells.
- Keep mathematical content inside cells in supported notation.
- If a table's visual layout is essential (merged cells, unusual borders, complex nested layout), also supply a faithful SVG/raster asset. The semantic table remains useful for review and accessibility.

### 4.3 Graphs

- Supply a faithful SVG or raster rendering as the target-visible asset.
- When source data is known, include axes, units, labels, plotted coordinates/functions and curve/segment descriptions in the manifest.
- Do not infer exact coordinates from a low-resolution scan when they are not legible. Mark uncertain values for human review.
- Keep graph labels and legends legible at mobile display size.
- A graph image is the target rendering; manifest data is supplementary and must not be treated as a native chart object.

### 4.4 Diagrams and illustrations

- Supply SVG for clean vector drawings where practical; use PNG/WebP for complex raster-only artwork.
- Include every visible label, arrow, dimension, symbol and legend in the visual.
- Include a concise alt text and a fuller description where relationships matter.
- Do not invent missing labels or geometry.
- Keep a stable asset ID and explicit question association.

### 4.5 Chemistry, circuits and geometry

- Preserve the exact visible structure and labels in SVG/raster form.
- Where possible, include semantic details in manifest data (for example atom labels/bonds, circuit component names/connections, or geometric point labels/relationships).
- Semantic data is supplementary; the target engine displays the supplied image.
- Do not claim semantic understanding if only a raster image was preserved.

## 5. Placement and references

- Use globally unique, stable asset IDs within a paper bundle.
- Use `{{ASSET_ID}}` in the question statement, option, passage, assertion, reason or solution at the intended display position.
- Add each used ID to the question's `assetIds` list.
- Ensure the top-level canonical `assets` map contains the matching ID.
- Ensure the manifest's file and question references agree with the canonical document.
- A shared asset may be referenced by more than one question only when that is intentional and documented.

The target engine currently performs placeholder substitution for question rich-text fields and passage content. It does not render arbitrary standalone SVG source embedded directly in a question string.

## 6. PaperForge processing pipeline

1. **Package intake:** accept the supported bundle, enforce compressed and expanded size limits, reject path traversal and unsupported file types.
2. **Document parse:** parse `paper.json` and `visual-manifest.json`; report syntax and schema diagnostics.
3. **Cross-reference validation:** verify every question, asset ID, manifest record and file path.
4. **Asset inspection:** inspect raster file signatures, MIME type, file size and SVG safety; do not trust filename extensions alone. Image-dimension inspection remains a follow-up hardening item.
5. **Normalization:** resolve each visual asset to a self-contained data URL and retain manifest semantics/provenance internally.
6. **Canonical validation:** validate the paper against the canonical model and marking rules.
7. **Target export:** emit schemaVersion 1 JSON with the resolved assets.
8. **Target compatibility validation:** run the pinned target validator/parser oracle.
9. **Human review:** show each question with its visuals and highlight uncertain OCR/visual interpretation.
10. **Export:** enable download only when blocking errors are cleared; clearly report warnings and review flags.

PDF/DOCX/scanned-paper extraction is a separate source-adapter milestone. It should feed the same canonical representation and visual-asset pipeline rather than creating a second target exporter.

## 7. Validation and review requirements

Blocking errors:
- Missing referenced asset or missing file.
- Duplicate or malformed asset ID.
- Manifest question ID does not exist.
- Unsupported or unsafe file type.
- Asset source cannot be converted to a target-accepted representation.
- Invalid SVG content or prohibited external references.
- A target question references an asset that is absent from the exported asset map.
- A package path escapes the bundle root.

Review warnings:
- Raster image appears low-resolution or unusually large.
- Text/labels are too small for mobile display.
- Graph metadata is absent where graph semantics could be useful.
- OCR or diagram interpretation has low confidence.
- Manifest description and visible asset may disagree.
- Asset exists but is not referenced by a question.
- A table is represented only as an image even though its cell data could be extracted.

PaperForge must not claim that it has verified mathematical correctness merely because a graph or equation was parsed successfully.

## 8. Security, portability and limits

- Treat all package files, SVG, HTML, JSON and URLs as untrusted.
- Never execute embedded scripts, macros, HTML, SVG event handlers or remote content.
- Reject archive path traversal, symlinks where unsafe, decompression bombs and unreasonable dimensions/file sizes.
- Prefer embedded data URLs for exported portability; enforce a total JSON/export size budget.
- Keep original source assets available for review, but do not include unrelated source files in the target JSON.
- The target runtime's HTTPS filter is browser-side and cannot guarantee DNS resolution safety.
- Target schemaVersion 1 has no native graph, circuit, chemistry-structure or geometry data model. Such content is displayed as images.

## 9. Acceptance test matrix

The implementation is not complete until a generated mixed-content paper proves:

| Test fixture | Required assertion |
|---|---|
| Plain text question | Wording survives import/export unchanged |
| Equation with fractions, roots, superscripts and subscripts | Notation survives and renders |
| HTML table | Correct row/column order and readable rendering |
| SVG geometry diagram | Asset is accepted and visible |
| SVG graph with manifest data | Graph is visible; metadata remains associated |
| Raster diagram | Data URL is accepted and visible |
| Question with two assets | Both render in the intended positions |
| Shared passage with an asset | Passage and visual render correctly |
| Missing asset file | Import blocked with a question-specific diagnostic |
| Unsafe SVG | Import/export blocked safely |
| Unreferenced asset | Warning shown |
| Mobile viewport | No clipping; labels remain legible |
| Exported target JSON | Passes the pinned target parser and loads in the actual JEE Test Website |

The final acceptance exercise must use a small, original test paper with Physics, Chemistry and Mathematics content. It must include text, equations, a table, at least one graph, and at least one diagram. The exported JSON must be loaded into the target website and visually inspected; schema validation alone is insufficient.

## 10. Decisions and implementation status

### Confirmed decisions

1. **ZIP is the standard Claude-to-PaperForge interchange format.** A bundle contains `paper.json`, `visual-manifest.json`, and an `assets/` directory. A single giant JSON file is not the standard workflow.
2. **SVG is preferred for clean vector diagrams and graphs.** Raster assets are appropriate for complex or inherently raster imagery.
3. Exported target JSON should be self-contained using target-accepted data URLs wherever practical.

### Limits to establish during implementation

The current importer enforces: 25 MiB compressed ZIP; 50 MiB expanded archive; 300 entries; 5 MiB `paper.json`; 2 MiB manifest; 10 MiB per asset; 15 MiB combined visual assets. ZIP64, encrypted and multi-disk archives are not supported. Image-dimension and final serialized JSON-size checks remain follow-up hardening items; test practical browser and target-engine performance before increasing limits.

The ZIP importer and asset resolver now exist on the feature branch, but are not yet merged or deployed. PDF/DOCX/scanned-document adapters are not implemented.
