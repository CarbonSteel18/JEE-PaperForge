# Claude Output Guide — PaperForge Canonical JSON

Use this format when asking Claude to draft a paper for PaperForge. PaperForge imports this authoring format and converts it into the JEE Test Website schemaVersion 1 format.

## Reusable instruction for Claude

Create an exam paper as a PaperForge canonical JSON document.

Return exactly one valid JSON object. Do not wrap it in Markdown fences, do not add commentary before or after it, and do not use trailing commas.

The root must contain:
- canonicalVersion: 1
- metadata
- configuration
- sections
- questions
- answerKey
- solutions

Use unique question IDs and section IDs. Section IDs may contain only letters, numbers, underscores and hyphens. Every question must reference an existing section.

Keep question prompts and choices inside questions. Put all correct answers in the separate answerKey object, keyed by question ID. Put worked solutions in the separate solutions object, also keyed by question ID. Do not put answer or solution fields inside question objects.

Every question must have an answer-key entry before final export. Do not guess an answer if uncertain. If an answer cannot be independently verified, report that uncertainty outside the JSON rather than silently inventing a key.

Supported question types:
- single: answerType single, statement and options.
- multiple: answerType multiple, statement and options.
- numerical: answerType numerical, statement and optional tolerance.
- diagram: answerType single, multiple or numerical; use statement and assetIds when a diagram asset is referenced.
- assertion: assertion and reason, with answerType single, multiple or numerical.
- matrix interactive: type matrix, mode interactive, answerType multiple, statement, and matrix left/right lists. Put the row-wise letter answers in answerKey using kind matrix. Include a question-level marking object with positive partialPerCorrect.
- matrix legacy: type matrix, mode legacy, answerType single or multiple, statement, options and matrix left/right lists. Put its answer in answerKey using kind single or multiple.
- comprehension: answerType single, multiple or numerical; include statement and either inline passage text or passageRef to a top-level passages entry.

Answer-key entry kinds:
- single: { "kind": "single", "answer": "B" }
- multiple: { "kind": "multiple", "answer": ["A", "C"] }
- numerical: { "kind": "numerical", "answer": 2.5 }
- interactive matrix: { "kind": "matrix", "answer": [["A"], ["B", "C"]] }

Provide a complete marking scheme for each answer kind used, either in configuration.defaultMarking, the relevant section.marking entry, or the question's own marking. The precedence is question → section → paper default. A question-level marking object replaces the whole scheme.

Metadata totalMarks is optional while drafting. If supplied, it must equal the sum of resolved correct marks. PaperForge derives totalQuestions and section question counts.

Do not include unknown fields. Do not invent asset URLs; use stable asset IDs and corresponding asset records. For visual-rich papers, follow [the Visual Content Specification](../architecture/VISUAL_CONTENT_SPEC.md). The required standard package workflow uses a ZIP containing `paper.json`, `visual-manifest.json`, and an `assets/` directory. For every diagram, graph, chemical structure, circuit or illustration, create a separate SVG (preferred for clean vector content) or raster asset, give it a unique ID, include it in the canonical `assets` map with a relative `assets/...` path and concise `alt` text, list its ID in the question's `assetIds`, and insert `{{ASSET_ID}}` at the exact location in the relevant text. Add a manifest entry linking the asset to its question and describing its content; for graphs, include axes, units and known plotted data. Do not fabricate coordinates or labels. For tables, preserve the actual cell structure as simple HTML table markup (`table`, `thead`, `tbody`, `tr`, `th`, `td`) rather than flattening it into prose; use a visual asset as well only when the layout itself matters. Use `$...# Claude Output Guide — PaperForge Canonical JSON

Use this format when asking Claude to draft a paper for PaperForge. PaperForge imports this authoring format and converts it into the JEE Test Website schemaVersion 1 format.

## Reusable instruction for Claude

Create an exam paper as a PaperForge canonical JSON document.

Return exactly one valid JSON object. Do not wrap it in Markdown fences, do not add commentary before or after it, and do not use trailing commas.

The root must contain:
- canonicalVersion: 1
- metadata
- configuration
- sections
- questions
- answerKey
- solutions

Use unique question IDs and section IDs. Section IDs may contain only letters, numbers, underscores and hyphens. Every question must reference an existing section.

Keep question prompts and choices inside questions. Put all correct answers in the separate answerKey object, keyed by question ID. Put worked solutions in the separate solutions object, also keyed by question ID. Do not put answer or solution fields inside question objects.

Every question must have an answer-key entry before final export. Do not guess an answer if uncertain. If an answer cannot be independently verified, report that uncertainty outside the JSON rather than silently inventing a key.

Supported question types:
- single: answerType single, statement and options.
- multiple: answerType multiple, statement and options.
- numerical: answerType numerical, statement and optional tolerance.
- diagram: answerType single, multiple or numerical; use statement and assetIds when a diagram asset is referenced.
- assertion: assertion and reason, with answerType single, multiple or numerical.
- matrix interactive: type matrix, mode interactive, answerType multiple, statement, and matrix left/right lists. Put the row-wise letter answers in answerKey using kind matrix. Include a question-level marking object with positive partialPerCorrect.
- matrix legacy: type matrix, mode legacy, answerType single or multiple, statement, options and matrix left/right lists. Put its answer in answerKey using kind single or multiple.
- comprehension: answerType single, multiple or numerical; include statement and either inline passage text or passageRef to a top-level passages entry.

Answer-key entry kinds:
- single: { "kind": "single", "answer": "B" }
- multiple: { "kind": "multiple", "answer": ["A", "C"] }
- numerical: { "kind": "numerical", "answer": 2.5 }
- interactive matrix: { "kind": "matrix", "answer": [["A"], ["B", "C"]] }

Provide a complete marking scheme for each answer kind used, either in configuration.defaultMarking, the relevant section.marking entry, or the question's own marking. The precedence is question → section → paper default. A question-level marking object replaces the whole scheme.

Metadata totalMarks is optional while drafting. If supplied, it must equal the sum of resolved correct marks. PaperForge derives totalQuestions and section question counts.

 for supported inline mathematical expressions. The target engine displays graphs and diagrams as images; manifest data is supplementary, not a native graph object. The ZIP package importer is planned and is not yet available in the current PaperForge UI. Use English unless the user requests another language.

## Minimal structural template

This is a structural example only, not a complete exam paper:

```json
{
  "canonicalVersion": 1,
  "metadata": {
    "title": "Example Practice Paper",
    "exam": "JEE Main",
    "category": "JEE Main",
    "language": "English",
    "durationMinutes": 30
  },
  "configuration": {
    "defaultMarking": {
      "single": { "correct": 4, "wrong": -1 },
      "multiple": { "correct": 4, "wrong": -1, "partialPerCorrect": 1 },
      "numerical": { "correct": 4, "wrong": -1 }
    }
  },
  "sections": [
    { "id": "physics", "name": "Physics", "subject": "Physics" }
  ],
  "questions": [
    {
      "id": "PHY-001",
      "sectionId": "physics",
      "type": "single",
      "answerType": "single",
      "statement": "Question statement goes here.",
      "options": ["Option A", "Option B", "Option C", "Option D"]
    }
  ],
  "answerKey": {
    "PHY-001": { "kind": "single", "answer": "B" }
  },
  "solutions": {
    "PHY-001": "A concise, independently checked explanation."
  }
}
```

## Import and export workflow

1. Ask Claude to generate the canonical JSON.
2. Review question wording, calculations, answer keys and solutions.
3. Paste or upload the JSON into PaperForge.
4. Resolve any validation diagnostics.
5. Export target schemaVersion 1 JSON.
6. Import the exported file into the JEE Test Website and confirm the paper preview.

PaperForge validates structure and target compatibility. It cannot independently prove that a mathematical answer is correct; answer verification remains a separate editorial step.
