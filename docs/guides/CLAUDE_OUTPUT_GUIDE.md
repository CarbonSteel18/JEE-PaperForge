# Claude Output Guide — PaperForge ZIP Bundle

Use this guide whenever generating a paper for PaperForge. **The required deliverable is one ZIP file**, not a standalone JSON pasted into chat.

## Reusable instruction for Claude

Create a complete PaperForge bundle and return it as a downloadable ZIP named `paperforge-bundle.zip`.

The ZIP root must contain exactly these required items:

```text
paperforge-bundle.zip
├── paper.json
├── visual-manifest.json
└── assets/
    ├── PHY_Q03_FIG01.svg
    ├── MAT_Q07_GRAPH01.svg
    └── CHE_Q11_STRUCTURE01.svg
```

Do not put the required files inside an extra enclosing folder. Use UTF-8 filenames. Use ordinary ZIP compression (Deflate) or stored entries. Do not encrypt the archive.

### 1. paper.json

Create one valid PaperForge canonical JSON object. Do not wrap the JSON in Markdown fences.

The root must contain:
- `canonicalVersion: 1`
- `metadata`
- `configuration`
- `sections`
- `questions`
- `answerKey`
- `solutions`

Optional root fields include `passages`, `assets`, and `provenance`.

Use unique question IDs and section IDs. Section IDs may contain only letters, numbers, underscores and hyphens. Every question must reference an existing section.

Keep question prompts and choices inside questions. Put all correct answers in the separate `answerKey` object, keyed by question ID. Put worked solutions in the separate `solutions` object, also keyed by question ID. Do not put answer or solution fields inside question objects.

Every question must have an answer-key entry before final export. Do not guess an answer if uncertain. If an answer cannot be independently verified, flag the uncertainty in a separate generation note and do not silently invent a key.

Supported question types:
- `single`: answerType single, statement and options.
- `multiple`: answerType multiple, statement and options.
- `numerical`: answerType numerical, statement and optional tolerance.
- `diagram`: answerType single, multiple or numerical; use statement and `assetIds` when a diagram asset is referenced.
- `assertion`: assertion and reason, with answerType single, multiple or numerical.
- `matrix` interactive: mode interactive, answerType multiple, statement and matrix left/right lists. Put row-wise letter answers in answerKey using kind matrix. Include question-level marking with positive partialPerCorrect.
- `matrix` legacy: mode legacy, answerType single or multiple, statement, options and matrix left/right lists.
- `comprehension`: answerType single, multiple or numerical; include statement and either inline passage text or passageRef to a top-level passages entry.

Answer-key entry kinds:
- single: `{ "kind": "single", "answer": "B" }`
- multiple: `{ "kind": "multiple", "answer": ["A", "C"] }`
- numerical: `{ "kind": "numerical", "answer": 2.5 }`
- interactive matrix: `{ "kind": "matrix", "answer": [["A"], ["B", "C"]] }`

Provide a complete marking scheme for each answer kind used, either in configuration.defaultMarking, the relevant section.marking entry, or the question's own marking. The precedence is question → section → paper default. A question-level marking object replaces the whole scheme.

Metadata totalMarks is optional while drafting. If supplied, it must equal the sum of resolved correct marks. PaperForge derives totalQuestions and section question counts.

### 2. Visual assets

For every diagram, graph, chemical structure, circuit, geometry figure or illustration:

1. Create a separate asset file inside `assets/`.
2. Give it a unique ID using only letters, numbers, underscores and hyphens.
3. Prefer SVG for clean vector drawings and graphs. Use PNG, JPEG, GIF or WebP for raster imagery.
4. Add a matching entry in the `assets` object in `paper.json`, with `src` set to the exact relative path (for example `assets/PHY_Q03_FIG01.svg`) and a concise `alt` description.
5. Add the same ID to that question's `assetIds` array.
6. Insert the exact placeholder `{{ASSET_ID}}` in the question text at the position where the visual belongs.
7. Add a matching entry in `visual-manifest.json` linking the asset to its question.

Do not invent missing labels, measurements, geometry or graph coordinates. If the source does not establish a value, mark it as unknown rather than guessing.

The target website displays diagrams and graphs as images. The manifest's semantic data is supplementary; it does not create a native interactive graph or diagram in the target engine.

### 3. visual-manifest.json

Create a UTF-8 JSON object with this structure:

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
        "xAxis": { "label": "Time", "unit": "s" },
        "yAxis": { "label": "Position", "unit": "m" },
        "points": [[0, 0], [4, 8], [8, 8]]
      }
    }
  }
}
```

Allowed `kind` values:
- `diagram`
- `graph`
- `table`
- `chemical-structure`
- `circuit`
- `geometry`
- `illustration`

For graphs, include known axes, units, labels, plotted coordinates or functions and a concise description. Only include numerical data that is actually known from the question or generated source. The importer retains manifest data for traceability; the current target website renders the supplied graph image.

Each asset manifest entry must reference one existing question ID and one file inside `assets/`. Keep each asset associated with the question that uses it.

### 4. Tables and mathematical notation

- Preserve ordinary tables as semantic HTML table markup inside the relevant question text: `table`, `thead`, `tbody`, `tr`, `th`, and `td`.
- Keep all rows, columns, headings, units and cell contents in their correct positions.
- Do not flatten a table into prose.
- If a table's layout is itself essential, also create a faithful SVG or raster asset.
- Use `$...$` for supported inline mathematical expressions.
- Preserve symbols, units, subscripts, superscripts, fractions and punctuation. Do not replace readable mathematics with screenshots unnecessarily.

### 5. Target compatibility and quality

The target engine uses a restricted rich-text renderer and a restricted SVG profile. SVG assets must be self-contained and must not contain scripts, external references, CSS imports, event handlers, embedded images, animation or unsupported elements. Supported SVG elements include svg, g, polygon, polyline, line, rect, circle, ellipse, path, text and tspan.

Use legible labels and line weights suitable for mobile screens. Ensure the visual accurately matches the question text and the answer key. Review all calculations and answer keys independently.

### 6. Final output

Return:
- One downloadable `paperforge-bundle.zip` containing `paper.json`, `visual-manifest.json` and `assets/`.
- A short generation note outside the ZIP listing any uncertainties or assumptions that require human review.

Do not return only JSON when a ZIP bundle is requested. Do not include unrelated files in the archive.
