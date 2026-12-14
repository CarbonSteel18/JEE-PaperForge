import { describe, expect, it } from "vitest";
import { importPaperBundle } from "./paper-bundle";

const encoder = new TextEncoder();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function u16(view: DataView, offset: number, value: number) { view.setUint16(offset, value, true); }
function u32(view: DataView, offset: number, value: number) { view.setUint32(offset, value, true); }

function storedZip(files: Record<string, string>): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;

  for (const [name, content] of Object.entries(files)) {
    const nameBytes = encoder.encode(name);
    const data = encoder.encode(content);
    const crc = crc32(data);
    const local = new Uint8Array(30 + nameBytes.length + data.length);
    const lv = new DataView(local.buffer);
    u32(lv, 0, 0x04034b50);
    u16(lv, 4, 20);
    u16(lv, 6, 0x800);
    u16(lv, 8, 0);
    u32(lv, 14, crc);
    u32(lv, 18, data.length);
    u32(lv, 22, data.length);
    u16(lv, 26, nameBytes.length);
    local.set(nameBytes, 30);
    local.set(data, 30 + nameBytes.length);
    localParts.push(local);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    u32(cv, 0, 0x02014b50);
    u16(cv, 4, 20);
    u16(cv, 6, 20);
    u16(cv, 8, 0x800);
    u16(cv, 10, 0);
    u32(cv, 16, crc);
    u32(cv, 20, data.length);
    u32(cv, 24, data.length);
    u16(cv, 28, nameBytes.length);
    u32(cv, 42, localOffset);
    central.set(nameBytes, 46);
    centralParts.push(central);
    localOffset += local.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const count = centralParts.length;
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  u32(ev, 0, 0x06054b50);
  u16(ev, 8, count);
  u16(ev, 10, count);
  u32(ev, 12, centralSize);
  u32(ev, 16, localOffset);
  const result = new Uint8Array(localOffset + centralSize + eocd.length);
  let offset = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function asFile(bytes: Uint8Array, name = "fixture.zip"): File {
  const copy = bytes.slice();
  return {
    name,
    size: copy.byteLength,
    arrayBuffer: async () => copy.buffer,
  } as File;
}

const paper = {
  canonicalVersion: 1,
  metadata: {
    title: "Visual Bundle Test",
    exam: "JEE Main",
    category: "JEE Main",
    language: "English",
    durationMinutes: 10,
  },
  configuration: {
    defaultMarking: { single: { correct: 4, wrong: -1 } },
  },
  sections: [{ id: "physics", name: "Physics", subject: "Physics" }],
  questions: [{
    id: "PHY-001",
    sectionId: "physics",
    type: "diagram",
    answerType: "single",
    statement: "Refer to the figure {{PHY_Q01_FIG01}}. Which label is shown?",
    options: ["A", "B", "C", "D"],
    assetIds: ["PHY_Q01_FIG01"],
  }],
  answerKey: { "PHY-001": { kind: "single", answer: "A" } },
  solutions: { "PHY-001": "The figure labels the point A." },
  assets: { "PHY_Q01_FIG01": { src: "assets/PHY_Q01_FIG01.svg", alt: "A labelled point" } },
};

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="60"><circle cx="30" cy="30" r="10"/><text x="50" y="35">A</text></svg>';
const manifest = {
  manifestVersion: 1,
  assets: {
    PHY_Q01_FIG01: {
      file: "assets/PHY_Q01_FIG01.svg",
      questionId: "PHY-001",
      kind: "diagram",
      alt: "A labelled point",
      description: "A simple labelled point.",
      data: { point: [30, 30], label: "A" },
    },
  },
};

function validBundle() {
  return storedZip({
    "paper.json": JSON.stringify(paper),
    "visual-manifest.json": JSON.stringify(manifest),
    "assets/PHY_Q01_FIG01.svg": svg,
  });
}

describe("PaperForge ZIP bundle importer", () => {
  it("resolves visual assets into target-compatible data URLs", async () => {
    const result = await importPaperBundle(asFile(validBundle()));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.paper.assets?.PHY_Q01_FIG01?.src).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
    expect(result.paper.questions[0]?.assetIds).toContain("PHY_Q01_FIG01");
    expect(result.paper.visualManifest?.assets.PHY_Q01_FIG01?.data).toEqual({ point: [30, 30], label: "A" });
    expect(result.diagnostics).toEqual([]);
  });

  it("rejects non-ZIP files", async () => {
    const result = await importPaperBundle(asFile(encoder.encode("not a zip"), "paper.txt"));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.diagnostics[0]?.code).toBe("UNSUPPORTED_FILE");
  });

  it("rejects unsafe SVG content", async () => {
    const unsafe = svg.replace("</svg>", '<script>alert(1)</script></svg>');
    const result = await importPaperBundle(asFile(storedZip({
      "paper.json": JSON.stringify(paper),
      "visual-manifest.json": JSON.stringify(manifest),
      "assets/PHY_Q01_FIG01.svg": unsafe,
    })));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.diagnostics[0]?.code).toBe("UNSAFE_ASSET");
  });

  it("reports a missing referenced visual file", async () => {
    const result = await importPaperBundle(asFile(storedZip({
      "paper.json": JSON.stringify(paper),
      "visual-manifest.json": JSON.stringify(manifest),
    })));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.diagnostics[0]?.code).toBe("ASSET_FILE_MISSING");
  });

  it("rejects archive path traversal", async () => {
    const result = await importPaperBundle(asFile(storedZip({
      "paper.json": JSON.stringify(paper),
      "visual-manifest.json": JSON.stringify(manifest),
      "../outside.txt": "nope",
    })));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.diagnostics[0]?.code).toBe("BUNDLE_IMPORT_FAILED");
  });
});
