const workflow = [
  { number: "01", title: "Import source", description: "Bring in a paper draft from a supported file format.", status: "Planned" },
  { number: "02", title: "Normalize", description: "Convert source content into PaperForge's canonical model.", status: "Planned" },
  { number: "03", title: "Validate", description: "Check structure, question data, answer keys, and marking rules.", status: "Planned" },
  { number: "04", title: "Preview & export", description: "Review the paper, then export verified test-engine JSON.", status: "Planned" },
];

function App() {
  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="JEE PaperForge home">
          <span className="brand-mark">PF</span>
          <span>PaperForge<span className="brand-dot">.</span></span>
        </a>
        <span className="topbar-tag">PRIVATE WORKSPACE</span>
      </header>
      <section className="hero">
        <div className="eyebrow"><span className="eyebrow-line" /> EXAM PAPER WORKSHOP</div>
        <h1>Build papers.<br /><span>Verify every detail.</span></h1>
        <p className="hero-copy">A dedicated workspace to transform question drafts into clean, validated exam papers — ready for the JEE Test Website.</p>
        <div className="hero-status"><span className="status-pulse" /> Foundation initialized <span className="status-divider">/</span> Phase 0 schema audit next</div>
      </section>
      <section className="workflow-section" aria-labelledby="workflow-title">
        <div className="section-heading">
          <div><div className="eyebrow">THE PIPELINE</div><h2 id="workflow-title">From draft to test-ready</h2></div>
          <span className="section-count">04 STAGES</span>
        </div>
        <div className="workflow-grid">
          {workflow.map((step) => (
            <article className="workflow-card" key={step.number}>
              <div className="card-topline"><span className="step-number">{step.number}</span><span className="planned-tag">{step.status}</span></div>
              <h3>{step.title}</h3><p>{step.description}</p>
            </article>
          ))}
        </div>
      </section>
      <footer className="footer"><span>JEE PAPERFORGE <span className="footer-separator">/</span> v0.1.0</span><span>Built for precision, not guesswork.</span></footer>
    </main>
  );
}

export default App;
