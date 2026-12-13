import { useState, type ChangeEvent } from "react";
import { importCanonicalJson, MAX_CANONICAL_JSON_BYTES } from "./import/canonical-json";
import { importPaperBundle, MAX_ZIP_BUNDLE_BYTES } from "./import/paper-bundle";
import { exportTargetV1 } from "./export/target-v1";
import { samplePaper } from "./examples/sample-paper";
import type { CanonicalPaper } from "./domain/paper";

type Diagnostic = {
  code: string;
  message: string;
  path?: string;
  questionId?: string;
};

function App() {
  const [source, setSource] = useState("");
  const [paper, setPaper] = useState<CanonicalPaper | null>(null);
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [exportJson, setExportJson] = useState<string | null>(null);
  const [notice, setNotice] = useState("Paste a canonical JSON draft or load the sample paper.");
  const [sourceName, setSourceName] = useState("");

  function processPaper(importedPaper: CanonicalPaper, importDiagnostics: Diagnostic[] = []) {
    setPaper(importedPaper);
    const exported = exportTargetV1(importedPaper);
    if (!exported.ok) {
      setExportJson(null);
      setDiagnostics([...importDiagnostics, ...exported.diagnostics]);
      setNotice("Draft imported, but target export is blocked until the issues are resolved.");
      return;
    }
    setExportJson(JSON.stringify(exported.paper, null, 2));
    setDiagnostics(importDiagnostics);
    setNotice(importDiagnostics.length > 0
      ? "Imported and exported. Review the non-blocking bundle warnings."
      : "Validated successfully. Target JSON is ready to export.");
  }

  function processSource(raw: string) {
    const imported = importCanonicalJson(raw);
    if (!imported.ok) {
      setPaper(null);
      setExportJson(null);
      setDiagnostics(imported.diagnostics);
      setNotice("Import validation failed. Fix the reported issues and try again.");
      return;
    }
    processPaper(imported.paper);
  }

  function handleValidate() {
    if (!source.trim()) {
      setPaper(null);
      setExportJson(null);
      setDiagnostics([{ code: "EMPTY_INPUT", message: "Paste canonical JSON or choose a JSON file first." }]);
      setNotice("No source paper provided.");
      return;
    }
    processSource(source);
  }

  function handleLoadSample() {
    const sample = JSON.stringify(samplePaper, null, 2);
    setSource(sample);
    setSourceName("Built-in sample");
    processSource(sample);
  }

  async function handleBundleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_ZIP_BUNDLE_BYTES) {
      setPaper(null);
      setExportJson(null);
      setDiagnostics([{ code: "BUNDLE_TOO_LARGE", message: "The selected ZIP exceeds the 25 MiB limit." }]);
      setNotice("ZIP bundle is too large.");
      input.value = "";
      return;
    }
    const imported = await importPaperBundle(file);
    if (!imported.ok) {
      setPaper(null);
      setExportJson(null);
      setDiagnostics(imported.diagnostics);
      setSource("");
      setSourceName(file.name);
      setNotice("ZIP bundle import failed. Review the diagnostics and correct the bundle.");
      input.value = "";
      return;
    }
    setSource("");
    setSourceName(file.name);
    processPaper(imported.paper, imported.diagnostics);
    input.value = "";
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".json")) {
      setPaper(null);
      setExportJson(null);
      setDiagnostics([{ code: "UNSUPPORTED_FILE", message: "Only .json canonical draft files are supported in this version." }]);
      setNotice("Unsupported file type.");
      input.value = "";
      return;
    }

    if (file.size > MAX_CANONICAL_JSON_BYTES) {
      setPaper(null);
      setExportJson(null);
      setDiagnostics([{ code: "FILE_TOO_LARGE", message: "The selected file exceeds the 5 MiB import limit." }]);
      setNotice("File is too large.");
      input.value = "";
      return;
    }

    try {
      const raw = await file.text();
      setSource(raw);
      setSourceName(file.name);
      processSource(raw);
    } catch {
      setPaper(null);
      setExportJson(null);
      setDiagnostics([{ code: "FILE_READ_ERROR", message: "The selected file could not be read." }]);
      setNotice("File read failed.");
    }
    input.value = "";
  }

  function handleDownload() {
    if (!exportJson || !paper) return;
    const slug = paper.metadata.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "paper";
    const blob = new Blob([exportJson], { type: "application/json;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = slug + "-target-v1.json";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
  }

  function handleClear() {
    setSource("");
    setPaper(null);
    setDiagnostics([]);
    setExportJson(null);
    setSourceName("");
    setNotice("Workspace cleared. Your paper was only held in this browser session.");
  }

  const answerCount = paper ? Object.keys(paper.answerKey).length : 0;
  const solutionCount = paper ? Object.keys(paper.solutions).length : 0;
  const visualAssetEntries = paper ? Object.entries(paper.assets ?? {}) : [];

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="PaperForge home">
          <span className="brand-mark">PF</span>
          <span>PaperForge<span className="brand-dot">.</span></span>
        </a>
        <div className="topbar-meta">
          <span className="local-indicator"><span /> LOCAL PROCESSING</span>
          <span className="version-tag">v0.1.0</span>
        </div>
      </header>

      <section className="intro">
        <div className="eyebrow"><span className="eyebrow-rule" /> EXAM PAPER WORKSHOP</div>
        <h1>From draft to<br /><span>test-ready.</span></h1>
        <p>Import a PaperForge draft, check its structure and marking, then export JSON accepted by the JEE Test Website.</p>
        <div className="pipeline" aria-label="Paper workflow">
          <span className="pipeline-active">01 Import</span><i />
          <span>02 Validate</span><i />
          <span>03 Preview</span><i />
          <span>04 Export</span>
        </div>
      </section>

      <section className="workspace" aria-label="Paper authoring workspace">
        <section className="panel source-panel" aria-labelledby="source-heading">
          <div className="panel-heading">
            <div>
              <div className="panel-kicker">SOURCE INPUT</div>
              <h2 id="source-heading">Bring in your draft</h2>
            </div>
            <span className="step-chip">STEP 01</span>
          </div>

          <div className="input-actions">
            <label className="file-picker">
              <span className="file-picker-icon">↑</span>
              Choose ZIP bundle
              <input type="file" accept=".zip,application/zip" onChange={handleBundleChange} />
            </label>
            <label className="file-picker">
              <span className="file-picker-icon">↑</span>
              Choose JSON file
              <input type="file" accept=".json,application/json" onChange={handleFileChange} />
            </label>
            <button className="subtle-button" type="button" onClick={handleLoadSample}>Load sample</button>
            <button className="subtle-button" type="button" onClick={handleClear}>Clear</button>
          </div>

          {sourceName && <div className="source-name"><span className="file-dot" /> {sourceName}</div>}

          <label className="field-label" htmlFor="source-json">CANONICAL JSON / ZIP BUNDLE</label>
          <textarea
            id="source-json"
            className="source-editor"
            value={source}
            onChange={(event) => {
              setSource(event.target.value);
              setSourceName("Edited draft");
              setPaper(null);
              setExportJson(null);
              setDiagnostics([]);
              setNotice("Draft edited. Validate again before exporting.");
            }}
            placeholder={'Paste canonical JSON here, or import Claude\'s ZIP bundle above...\n\nZIP bundles contain paper.json, visual-manifest.json and the assets/ directory.'}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
          />

          <div className="editor-footer">
            <span>JSON: 5 MiB · ZIP: 25 MiB</span>
            <span>{new TextEncoder().encode(source).byteLength.toLocaleString()} bytes</span>
          </div>

          <button className="primary-button" type="button" onClick={handleValidate} disabled={sourceName.toLowerCase().endsWith(".zip")}>
            Validate &amp; preview <span>→</span>
          </button>

          <div className="privacy-note">
            <span className="privacy-icon">◎</span>
            <span><strong>Local by default.</strong> Paper content is processed in this browser session. Nothing is uploaded or saved to a server.</span>
          </div>
        </section>

        <section className="panel preview-panel" aria-labelledby="preview-heading">
          <div className="panel-heading">
            <div>
              <div className="panel-kicker">PAPER INSPECTOR</div>
              <h2 id="preview-heading">Validation &amp; preview</h2>
            </div>
            <span className={exportJson ? "status-chip ready" : "status-chip"}>{exportJson ? "READY" : "WAITING"}</span>
          </div>

          <p className="status-message" role="status" aria-live="polite">{notice}</p>

          {diagnostics.length > 0 && (
            <div className="diagnostics" role="alert">
              <div className="diagnostics-title">{diagnostics.length} issue{diagnostics.length === 1 ? "" : "s"} found</div>
              {diagnostics.map((item, index) => (
                <div className="diagnostic-item" key={item.code + "-" + index}>
                  <span className="diagnostic-code">{item.code}</span>
                  <span>{item.path ? item.path + ": " : ""}{item.message}</span>
                  {item.questionId && <span className="diagnostic-question">Question {item.questionId}</span>}
                </div>
              ))}
            </div>
          )}

          {!paper && diagnostics.length === 0 && (
            <div className="empty-preview">
              <div className="empty-icon">◇</div>
              <h3>Your paper preview will appear here</h3>
              <p>Load the sample or import a canonical JSON draft to inspect sections, questions, answers and marking.</p>
            </div>
          )}

          {paper && (
            <div className="paper-preview">
              <div className="paper-title-row">
                <div>
                  <div className="paper-category">{paper.metadata.category} · {paper.metadata.language}</div>
                  <h3>{paper.metadata.title}</h3>
                  <p>{paper.metadata.exam} <span>·</span> {paper.metadata.durationMinutes} minutes</p>
                </div>
                <div className="paper-total">
                  <strong>{exportJson ? "VALID" : "DRAFT"}</strong>
                  <span>{paper.metadata.totalMarks ?? "—"} marks declared</span>
                </div>
              </div>

              <div className="stat-grid">
                <div className="stat-card"><strong>{paper.questions.length}</strong><span>Questions</span></div>
                <div className="stat-card"><strong>{paper.sections.length}</strong><span>Sections</span></div>
                <div className="stat-card"><strong>{answerCount}/{paper.questions.length}</strong><span>Answer keys</span></div>
                <div className="stat-card"><strong>{solutionCount}</strong><span>Solutions</span></div>
              </div>

              {visualAssetEntries.length > 0 && (
                <div className="visual-assets">
                  <div className="preview-section-heading">
                    <div><span className="section-dot" /> <strong>Visual assets</strong></div>
                    <span>{visualAssetEntries.length} files</span>
                  </div>
                  <div className="visual-asset-grid">
                    {visualAssetEntries.map(([id, asset]) => {
                      const detail = paper.visualManifest?.assets[id];
                      const embedded = asset.src.startsWith("data:image/");
                      return (
                        <div className="visual-asset-card" key={id}>
                          {embedded
                            ? <img src={asset.src} alt={asset.alt ?? detail?.alt ?? id} />
                            : <div className="visual-asset-placeholder">Preview unavailable for non-embedded asset</div>}
                          <div className="visual-asset-copy">
                            <strong>{id}</strong>
                            <span>{detail?.kind ?? "image asset"}</span>
                            {detail?.description && <p>{detail.description}</p>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="section-list">
                {paper.sections.map((section) => {
                  const questions = paper.questions.filter((question) => question.sectionId === section.id);
                  return (
                    <div className="preview-section" key={section.id}>
                      <div className="preview-section-heading">
                        <div><span className="section-dot" /> <strong>{section.name}</strong><span className="subject-label">{section.subject}</span></div>
                        <span>{questions.length} Q</span>
                      </div>
                      <div className="question-list">
                        {questions.map((question, index) => (
                          <div className="question-row" key={question.id}>
                            <span className="question-index">{String(index + 1).padStart(2, "0")}</span>
                            <span className="question-id">{question.id}</span>
                            <span className="question-type">{question.type}{question.type === "matrix" && question.mode === "interactive" ? " · interactive" : ""}</span>
                            <span className="question-key">{paper.answerKey[question.id] ? "KEYED" : "NO KEY"}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="export-area">
            <div className="export-copy">
              <span className="export-label">TARGET FORMAT</span>
              <strong>JEE Test Website · schemaVersion 1</strong>
              <span>Export is enabled only when validation and marking checks pass.</span>
            </div>
            <button className="export-button" type="button" onClick={handleDownload} disabled={!exportJson}>
              Download JSON <span>↓</span>
            </button>
          </div>

          {exportJson && (
            <details className="json-output">
              <summary>Inspect exported JSON</summary>
              <pre>{exportJson}</pre>
            </details>
          )}
        </section>
      </section>

      <footer className="footer">
        <span>JEE PAPERFORGE <i>/</i> v0.1.0</span>
        <span>Built for precision, not guesswork.</span>
      </footer>
    </main>
  );
}

export default App;
