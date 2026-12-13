import { canonicalPaperSchema, type CanonicalPaper } from "../domain/paper";

export const MAX_CANONICAL_JSON_BYTES = 5 * 1024 * 1024;

export type CanonicalJsonImportDiagnostic = {
  code: "FILE_TOO_LARGE" | "INVALID_JSON" | "INVALID_CANONICAL_PAPER";
  message: string;
  path?: string;
};

export type CanonicalJsonImportResult =
  | { ok: true; paper: CanonicalPaper; diagnostics: [] }
  | { ok: false; diagnostics: CanonicalJsonImportDiagnostic[] };

/**
 * Parses a PaperForge canonical JSON draft locally. The byte limit is checked
 * before JSON.parse so oversized input is rejected before object construction.
 */
export function importCanonicalJson(source: string): CanonicalJsonImportResult {
  const byteLength = new TextEncoder().encode(source).byteLength;
  if (byteLength > MAX_CANONICAL_JSON_BYTES) {
    return {
      ok: false,
      diagnostics: [{
        code: "FILE_TOO_LARGE",
        message: "Canonical JSON exceeds the 5 MiB import limit.",
      }],
    };
  }

  let input: unknown;
  try {
    input = JSON.parse(source) as unknown;
  } catch (error) {
    return {
      ok: false,
      diagnostics: [{
        code: "INVALID_JSON",
        message: error instanceof Error ? error.message : "The input is not valid JSON.",
      }],
    };
  }

  const parsed = canonicalPaperSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      diagnostics: parsed.error.issues.map((issue) => ({
        code: "INVALID_CANONICAL_PAPER",
        path: issue.path.join("."),
        message: issue.message,
      })),
    };
  }

  return { ok: true, paper: parsed.data, diagnostics: [] };
}
