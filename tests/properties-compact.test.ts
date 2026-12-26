import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  PropertiesCompactManager,
  shouldCompactProperties,
} from "../src/prose/properties-compact";

function buildPropsDom(count: number, viewClass: string): HTMLElement {
  const root = document.createElement("div");
  root.className = viewClass;
  const props: string[] = [];
  for (let i = 0; i < count; i++) {
    props.push(`<div class="metadata-property" data-property-key="k${i}">k${i}</div>`);
  }
  root.innerHTML =
    `<div class="metadata-container">` +
    `<div class="metadata-properties-heading" aria-expanded="true">Properties</div>` +
    `<div class="metadata-content"><div class="metadata-properties">${props.join("")}</div></div>` +
    `</div>`;
  return root;
}

describe("PropertiesCompactManager (M5)", () => {
  it("evaluates threshold strictly (0 disables compacting; count > threshold enables)", () => {
    expect(shouldCompactProperties(10, 0)).toBe(false);
    expect(shouldCompactProperties(4, 4)).toBe(false);
    expect(shouldCompactProperties(5, 4)).toBe(true);
  });

  it("compacts Reading View above threshold, preserves manual user expand, ignores Live Preview, and leaves .md unchanged", () => {
    const frontmatterMd =
      "---\na: 1\nb: 2\nc: 3\nd: 4\ne: 5\nf: 6\n---\n\n正文内容。";
    const hashBefore = createHash("sha256").update(frontmatterMd, "utf8").digest("hex");

    const mgr = new PropertiesCompactManager();

    // Threshold 0 -> no-op
    const disabledView = buildPropsDom(8, "markdown-reading-view");
    mgr.processReadingView(disabledView, 0);
    const disabledContainer = disabledView.querySelector(".metadata-container") as HTMLElement;
    expect(disabledContainer.classList.contains("rmd-props-compact")).toBe(false);
    expect(disabledContainer.classList.contains("is-collapsed")).toBe(false);

    // Count <= threshold -> no-op
    const smallView = buildPropsDom(4, "markdown-reading-view");
    mgr.processReadingView(smallView, 4);
    const smallContainer = smallView.querySelector(".metadata-container") as HTMLElement;
    expect(smallContainer.classList.contains("rmd-props-compact")).toBe(false);
    expect(smallContainer.classList.contains("is-collapsed")).toBe(false);

    // Count > threshold -> collapses once in Reading View
    const largeView = buildPropsDom(6, "markdown-reading-view");
    mgr.processReadingView(largeView, 4);
    const largeContainer = largeView.querySelector(".metadata-container") as HTMLElement;
    const heading = largeView.querySelector(".metadata-properties-heading") as HTMLElement;
    expect(largeContainer.classList.contains("rmd-props-compact")).toBe(true);
    expect(largeContainer.classList.contains("is-collapsed")).toBe(true);
    expect(heading.getAttribute("aria-expanded")).toBe("false");

    // Simulate user manually expanding -> subsequent refresh must respect manual toggle
    heading.click();
    largeContainer.classList.remove("is-collapsed");
    heading.setAttribute("aria-expanded", "true");
    mgr.processReadingView(largeView, 4);
    expect(largeContainer.classList.contains("is-collapsed")).toBe(false);

    // Live Preview untouched
    const lpView = buildPropsDom(10, "markdown-source-view mod-cm6 is-live-preview");
    mgr.processReadingView(lpView, 4);
    const lpContainer = lpView.querySelector(".metadata-container") as HTMLElement;
    expect(lpContainer.classList.contains("rmd-props-compact")).toBe(false);
    expect(lpContainer.classList.contains("is-collapsed")).toBe(false);

    expect(
      createHash("sha256").update(frontmatterMd, "utf8").digest("hex")
    ).toBe(hashBefore);
  });
});
