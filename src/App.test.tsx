import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "./App";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("PaperForge workspace", () => {
  it("renders the local import and export workspace", async () => {
    await act(async () => {
      root.render(<App />);
    });

    expect(container.textContent).toContain("PaperForge");
    expect(container.textContent).toContain("Bring in your draft");
    expect(container.textContent).toContain("Choose ZIP bundle");
    expect(container.textContent).not.toContain("Choose JSON file");
    expect(container.querySelector("#source-json")).not.toBeNull();
    expect(container.textContent).toContain("Validation & preview");
    expect(container.textContent).toContain("LOCAL PROCESSING");
  });

  it("loads the sample, validates it and enables target JSON download", async () => {
    await act(async () => {
      root.render(<App />);
    });

    const sampleButton = Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent?.includes("Load sample"));
    expect(sampleButton).toBeDefined();

    await act(async () => {
      sampleButton?.click();
    });

    expect(container.textContent).toContain("PaperForge Sample Paper");
    expect(container.textContent).toContain("Validated successfully");
    const downloadButton = Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent?.includes("Download JSON"));
    expect(downloadButton?.disabled).toBe(false);
  });
});
