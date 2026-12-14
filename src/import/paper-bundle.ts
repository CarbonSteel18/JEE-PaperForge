import { canonicalPaperSchema, type CanonicalPaper } from "../domain/paper";

export const MAX_ZIP_BUNDLE_BYTES = 25 * 1024 * 1024;
export const MAX_ZIP_EXPANDED_BYTES = 50 * 1024 * 1024;
export const MAX_BUNDLE_FILES = 300;
export const MAX_BUNDLE_ASSET_BYTES = 10 * 1024 * 1024;
const MAX_PAPER_JSON_BYTES = 5 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 2 * 1024 * 1024;

type BundleDiagnostic = { code: string; message: string; path?: string; questionId?: string };
type ZipEntry = { name: string; method: number; flags: number; crc: number; compressedSize: number; size: number; localOffset: number; externalAttributes: number };

export type BundleImportResult =
  | { ok: true; paper: CanonicalPaper; diagnostics: BundleDiagnostic[] }
  | { ok: false; diagnostics: BundleDiagnostic[] };

const decoder = new TextDecoder("utf-8", { fatal: true });

function fail(code: string, message: string, path?: string): BundleImportResult {
  return { ok: false, diagnostics: [{ code, message, ...(path ? { path } : {}) }] };
}

function safePath(name: string): boolean {
  if (!name || name.startsWith("/") || name.startsWith("\\") || /^[a-zA-Z]:/.test(name)) return false;
  if (name.includes("\\") || name.includes("\0")) return false;
  const parts = name.split("/");
  const checkedParts = name.endsWith("/") ? parts.slice(0, -1) : parts;
  return checkedParts.length > 0 && checkedParts.every((part) => part.length > 0 && part !== ".." && part !== ".");
}

function findEndOfCentralDirectory(view: DataView): number {
  const min = Math.max(0, view.byteLength - 22 - 65535);
  for (let offset = view.byteLength - 22; offset >= min; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) return offset;
  }
  return -1;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("This browser does not support ZIP deflate decompression. Use an up-to-date browser.");
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function parseDirectory(buffer: ArrayBuffer): ZipEntry[] {
  const view = new DataView(buffer);
  const eocd = findEndOfCentralDirectory(view);
  if (eocd < 0) throw new Error("The selected file is not a supported ZIP archive.");
  const disk = view.getUint16(eocd + 4, true);
  const centralDisk = view.getUint16(eocd + 6, true);
  const diskEntries = view.getUint16(eocd + 8, true);
  const totalEntries = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  if (disk !== 0 || centralDisk !== 0 || diskEntries !== totalEntries) throw new Error("Multi-disk ZIP archives are not supported.");
  if (totalEntries === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) throw new Error("ZIP64 archives are not supported yet.");
  if (totalEntries > MAX_BUNDLE_FILES) throw new Error("The ZIP contains too many entries (maximum 300).");
  if (centralOffset + centralSize > eocd) throw new Error("The ZIP central directory is malformed.");

  const entries: ZipEntry[] = [];
  let offset = centralOffset;
  let expandedTotal = 0;
  const names = new Set<string>();
  for (let index = 0; index < totalEntries; index += 1) {
    if (offset + 46 > view.byteLength || view.getUint32(offset, true) !== 0x02014b50) throw new Error("The ZIP central directory contains an invalid entry.");
    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const crc = view.getUint32(offset + 16, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const size = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const startDisk = view.getUint16(offset + 34, true);
    const externalAttributes = view.getUint32(offset + 38, true);
    const localOffset = view.getUint32(offset + 42, true);
    const nameStart = offset + 46;
    if (nameStart + nameLength + extraLength + commentLength > view.byteLength) throw new Error("A ZIP entry has invalid directory lengths.");
    if ((flags & 1) !== 0) throw new Error("Encrypted ZIP entries are not supported.");
    
    if (startDisk !== 0) throw new Error("Multi-disk ZIP entries are not supported.");
    if (method !== 0 && method !== 8) throw new Error("Only stored and deflate-compressed ZIP entries are supported.");
    const nameBytes = new Uint8Array(buffer, nameStart, nameLength);
    if ((flags & 0x800) === 0 && nameBytes.some((byte) => byte > 0x7f)) throw new Error("Non-ASCII ZIP filenames must use UTF-8 encoding.");
    const name = decoder.decode(nameBytes);
    if (!safePath(name)) throw new Error("Unsafe ZIP entry path: " + name);
    if (names.has(name)) throw new Error("Duplicate ZIP entry: " + name);
    names.add(name);
    const unixMode = externalAttributes >>> 16;
    if (((unixMode >>> 12) & 0xf) === 0xa) throw new Error("Symbolic links are not permitted in ZIP bundles.");
    if (!name.endsWith("/")) {
      expandedTotal += size;
      if (expandedTotal > MAX_ZIP_EXPANDED_BYTES) throw new Error("The expanded ZIP exceeds the 50 MiB safety limit.");
      if (compressedSize === 0 && size > 0) throw new Error("A ZIP entry has an invalid compressed size.");
      if (compressedSize > 0 && size / compressedSize > 1000) throw new Error("A ZIP entry has an unsafe compression ratio.");
      entries.push({ name, method, flags, crc, compressedSize, size, localOffset, externalAttributes });
    }
    offset = nameStart + nameLength + extraLength + commentLength;
  }
  return entries;
}

async function readEntry(buffer: ArrayBuffer, entry: ZipEntry): Promise<Uint8Array> {
  const view = new DataView(buffer);
  const offset = entry.localOffset;
  if (offset + 30 > view.byteLength || view.getUint32(offset, true) !== 0x04034b50) throw new Error("Invalid local ZIP header for " + entry.name);
  const nameLength = view.getUint16(offset + 26, true);
  const extraLength = view.getUint16(offset + 28, true);
  if (offset + 30 + nameLength + extraLength > view.byteLength) throw new Error("Invalid local ZIP filename header for " + entry.name);
  const localName = decoder.decode(new Uint8Array(buffer, offset + 30, nameLength));
  if (localName !== entry.name) throw new Error("ZIP central and local filenames do not match for " + entry.name);
  const start = offset + 30 + nameLength + extraLength;
  const end = start + entry.compressedSize;
  if (end > view.byteLength) throw new Error("Truncated ZIP entry: " + entry.name);
  const compressed = new Uint8Array(buffer, start, entry.compressedSize);
  const result = entry.method === 0 ? new Uint8Array(compressed) : await inflateRaw(compressed);
  if (result.byteLength !== entry.size) throw new Error("Expanded size mismatch for " + entry.name);
  if (crc32(result) !== entry.crc) throw new Error("Checksum mismatch for " + entry.name);
  return result;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunkSize, bytes.length)));
  }
  return btoa(binary);
}

function sniffMime(name: string, bytes: Uint8Array): "image/png" | "image/jpeg" | "image/gif" | "image/webp" | "image/svg+xml" | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 6 && String.fromCharCode(...bytes.subarray(0, 6)).startsWith("GIF8")) return "image/gif";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP") return "image/webp";
  if (name.toLowerCase().endsWith(".svg")) return "image/svg+xml";
  return null;
}

function svgDataUrl(bytes: Uint8Array): string {
  const raw = decoder.decode(bytes);
  if (!/^\s*<svg\b[\s\S]*<\/svg>\s*$/i.test(raw)) throw new Error("SVG asset must contain one complete SVG element.");
  if (/<\s*(script|foreignObject|iframe|object|embed|style|a|image|use|animate|set)\b|\bon[a-z]+\s*=|(?:href|xlink:href)\s*=|url\s*\(|@import|<!ENTITY|<!DOCTYPE/i.test(raw)) {
    throw new Error("SVG contains content prohibited by the target test engine.");
  }
  const tags = raw.match(/<\/?([a-zA-Z][\w:-]*)\b/g) ?? [];
  const allowed = new Set(["svg", "g", "polygon", "polyline", "line", "rect", "circle", "ellipse", "path", "text", "tspan"]);
  for (const tag of tags) {
    const name = tag.replace(/[<>/]/g, "").toLowerCase();
    if (!allowed.has(name)) throw new Error("SVG element is not supported by the target test engine: " + name);
  }
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(raw);
}

function validateManifest(input: unknown): { manifestVersion: 1; assets: Record<string, { file: string; questionId: string; kind: string; alt?: string; description?: string; data?: unknown }> } {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("visual-manifest.json must contain an object.");
  const manifest = input as Record<string, unknown>;
  if (manifest.manifestVersion !== 1) throw new Error("Unsupported visual manifest version; expected manifestVersion 1.");
  if (!manifest.assets || typeof manifest.assets !== "object" || Array.isArray(manifest.assets)) throw new Error("visual-manifest.json must contain an assets object.");
  const allowedKinds = new Set(["diagram", "graph", "table", "chemical-structure", "circuit", "geometry", "illustration"]);
  const assets: Record<string, { file: string; questionId: string; kind: string; alt?: string; description?: string; data?: unknown }> = {};
  for (const [id, raw] of Object.entries(manifest.assets as Record<string, unknown>)) {
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) throw new Error("Invalid manifest asset ID: " + id);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Manifest entry " + id + " must be an object.");
    const item = raw as Record<string, unknown>;
    if (typeof item.file !== "string" || !safePath(item.file) || !item.file.startsWith("assets/")) throw new Error("Manifest entry " + id + " must point to a safe path inside assets/.");
    if (typeof item.questionId !== "string" || !item.questionId.trim()) throw new Error("Manifest entry " + id + " needs a questionId.");
    if (typeof item.kind !== "string" || !allowedKinds.has(item.kind)) throw new Error("Manifest entry " + id + " has an unsupported visual kind.");
    assets[id] = {
      file: item.file,
      questionId: item.questionId,
      kind: item.kind,
      ...(typeof item.alt === "string" ? { alt: item.alt } : {}),
      ...(typeof item.description === "string" ? { description: item.description } : {}),
      ...(item.data !== undefined ? { data: item.data } : {}),
    };
  }
  return { manifestVersion: 1, assets };
}

/**
 * Imports the agreed PaperForge ZIP interchange bundle in-browser.
 * The archive is inspected before files are read; assets are signature-checked
 * and normalized to target-compatible data URLs before canonical validation.
 */
export async function importPaperBundle(file: File): Promise<BundleImportResult> {
  if (file.size > MAX_ZIP_BUNDLE_BYTES) return fail("BUNDLE_TOO_LARGE", "ZIP bundle exceeds the 25 MiB compressed-size limit.");
  if (!file.name.toLowerCase().endsWith(".zip")) return fail("UNSUPPORTED_FILE", "Choose a .zip PaperForge bundle.");
  try {
    const buffer = await file.arrayBuffer();
    const entries = parseDirectory(buffer);
    const byName = new Map(entries.map((entry) => [entry.name, entry]));
    const paperEntry = byName.get("paper.json");
    const manifestEntry = byName.get("visual-manifest.json");
    if (!paperEntry || !manifestEntry) return fail("BUNDLE_FILES_MISSING", "ZIP root must contain paper.json and visual-manifest.json.");
    if (paperEntry.size > MAX_PAPER_JSON_BYTES) return fail("PAPER_JSON_TOO_LARGE", "paper.json exceeds the 5 MiB limit.", "paper.json");
    if (manifestEntry.size > MAX_MANIFEST_BYTES) return fail("MANIFEST_TOO_LARGE", "visual-manifest.json exceeds the 2 MiB limit.", "visual-manifest.json");

    const paperText = decoder.decode(await readEntry(buffer, paperEntry));
    const manifestText = decoder.decode(await readEntry(buffer, manifestEntry));
    const rawPaper: unknown = JSON.parse(paperText);
    const rawManifest: unknown = JSON.parse(manifestText);
    const manifest = validateManifest(rawManifest);
    if (!rawPaper || typeof rawPaper !== "object" || Array.isArray(rawPaper)) return fail("INVALID_PAPER_JSON", "paper.json must contain a JSON object.");
    const paperObject = rawPaper as Record<string, unknown>;
    if (!paperObject.assets || typeof paperObject.assets !== "object" || Array.isArray(paperObject.assets)) return fail("PAPER_ASSETS_REQUIRED", "paper.json must contain an assets object for every visual asset.");
    const sourceAssets = paperObject.assets as Record<string, unknown>;
    const questions = Array.isArray(paperObject.questions) ? paperObject.questions as Array<Record<string, unknown>> : [];
    const questionById = new Map(questions.filter((q) => typeof q.id === "string").map((q) => [q.id as string, q] as const));
    const diagnostics: BundleDiagnostic[] = [];
    const normalizedAssets: Record<string, { src: string; alt?: string }> = {};
    let totalAssetBytes = 0;

    for (const [id, manifestAsset] of Object.entries(manifest.assets)) {
      const question = questionById.get(manifestAsset.questionId);
      if (!question) return fail("UNKNOWN_MANIFEST_QUESTION", "Manifest asset " + id + " references unknown question " + manifestAsset.questionId + ".", "visual-manifest.json");
      const questionAssetIds = Array.isArray(question.assetIds) ? question.assetIds : [];
      if (!questionAssetIds.includes(id)) return fail("ASSET_NOT_LINKED_TO_QUESTION", "Question " + manifestAsset.questionId + " must list " + id + " in assetIds.", "paper.json");
      const textFields: string[] = [];
      for (const key of ["statement", "assertion", "reason", "passage"]) {
        if (typeof question[key] === "string") textFields.push(question[key] as string);
      }
      if (Array.isArray(question.options)) textFields.push(...question.options.filter((value): value is string => typeof value === "string"));
      if (typeof question.passageRef === "string") {
        const passages = paperObject.passages;
        if (passages && typeof passages === "object" && !Array.isArray(passages)) {
          const passage = (passages as Record<string, unknown>)[question.passageRef];
          if (passage && typeof passage === "object" && typeof (passage as Record<string, unknown>).text === "string") {
            textFields.push((passage as Record<string, unknown>).text as string);
          }
        }
      }
      if (!textFields.some((value) => value.includes("{{" + id + "}}"))) {
        return fail("ASSET_PLACEHOLDER_MISSING", "Question " + manifestAsset.questionId + " must contain the placeholder {{" + id + "}} where the visual should appear.", "paper.json");
      }
      const sourceAsset = sourceAssets[id];
      if (!sourceAsset || typeof sourceAsset !== "object" || Array.isArray(sourceAsset) || typeof (sourceAsset as Record<string, unknown>).src !== "string") {
        return fail("ASSET_RECORD_MISSING", "paper.json is missing the asset record for " + id + ".", "paper.json");
      }
      const sourcePath = (sourceAsset as Record<string, unknown>).src as string;
      if (sourcePath !== manifestAsset.file) return fail("ASSET_PATH_MISMATCH", "Asset " + id + " has different paths in paper.json and visual-manifest.json.", "paper.json");
      const entry = byName.get(manifestAsset.file);
      if (!entry) return fail("ASSET_FILE_MISSING", "Asset file for " + id + " was not found: " + manifestAsset.file, manifestAsset.file);
      if (!manifestAsset.file.startsWith("assets/") || entry.size > MAX_BUNDLE_ASSET_BYTES) return fail("ASSET_TOO_LARGE", "Asset " + id + " exceeds the 10 MiB per-asset limit.", manifestAsset.file);
      const bytes = await readEntry(buffer, entry);
      totalAssetBytes += bytes.byteLength;
      if (totalAssetBytes > 15 * 1024 * 1024) return fail("ASSETS_TOTAL_TOO_LARGE", "Combined visual assets exceed the 15 MiB export budget.");
      const mime = sniffMime(manifestAsset.file, bytes);
      if (!mime) return fail("UNSUPPORTED_ASSET_TYPE", "Asset " + id + " is not a supported PNG, JPEG, GIF, WebP or SVG file.", manifestAsset.file);
      let src: string;
      try {
        src = mime === "image/svg+xml" ? svgDataUrl(bytes) : "data:" + mime + ";base64," + bytesToBase64(bytes);
      } catch (error) {
        return fail("UNSAFE_ASSET", error instanceof Error ? error.message : "Asset could not be validated.", manifestAsset.file);
      }
      const alt = manifestAsset.alt ?? (typeof (sourceAsset as Record<string, unknown>).alt === "string" ? (sourceAsset as Record<string, unknown>).alt as string : undefined);
      normalizedAssets[id] = { src, ...(alt ? { alt } : {}) };
    }

    for (const id of Object.keys(sourceAssets)) {
      if (!manifest.assets[id]) diagnostics.push({ code: "ASSET_NOT_IN_MANIFEST", message: "Asset " + id + " is present in paper.json but absent from visual-manifest.json." });
    }
    const referenced = new Set<string>();
    for (const question of questions) {
      if (Array.isArray(question.assetIds)) for (const id of question.assetIds) if (typeof id === "string") referenced.add(id);
    }
    for (const id of Object.keys(manifest.assets)) {
      if (!referenced.has(id)) diagnostics.push({ code: "UNREFERENCED_ASSET", message: "Asset " + id + " is not referenced by a question." });
    }
    for (const entry of entries) {
      if (entry.name.startsWith("assets/") && !Object.values(manifest.assets).some((asset) => asset.file === entry.name)) {
        diagnostics.push({ code: "ORPHAN_ASSET_FILE", message: "File " + entry.name + " is not referenced by the visual manifest.", path: entry.name });
      }
    }

    const parsed = canonicalPaperSchema.safeParse({ ...paperObject, assets: normalizedAssets, visualManifest: manifest });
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
    return { ok: true, paper: parsed.data, diagnostics };
  } catch (error) {
    return fail("BUNDLE_IMPORT_FAILED", error instanceof Error ? error.message : "The ZIP bundle could not be processed.");
  }
}
