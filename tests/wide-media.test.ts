import type { App } from "obsidian";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "../src/constants";
import { DiagramZoomModal } from "../src/prose/diagram-zoom-modal";
import {
  WideMediaPipeline,
  measureSvgNaturalWidth,
  measureWideCodeWidth,
} from "../src/prose/wide-media";
import { BreakoutLayoutManager } from "../src/table/breakout";

function makeSvg(attrs: string): SVGSVGElement {
  const host = document.createElement("div");
  host.innerHTML = `<svg ${attrs}></svg>`;
  return host.querySelector("svg") as unknown as SVGSVGElement;
}

describe("wide-media — SVG & Wide Code Measurement (M1)", () => {
  it("resolves viewBox first, then numeric width (ignoring %), then Mermaid style max-width, then bounding rect", () => {
    expect(measureSvgNaturalWidth(makeSvg(`viewBox="0 0 1280 420" width="100%"`))).toBe(1280);
    expect(measureSvgNaturalWidth(makeSvg(`width="940"`))).toBe(940);
    expect(measureSvgNaturalWidth(makeSvg(`width="100%" style="max-width: 1180px;"`))).toBe(1180);
    expect(measureSvgNaturalWidth(makeSvg(`width="100%"`))).toBe(0);

    const rectSvg = makeSvg(`width="100%"`);
    rectSvg.getBoundingClientRect = () =>
      ({ width: 812.3, height: 300, left: 0, right: 812.3, top: 0, bottom: 300 } as DOMRect);
    expect(measureSvgNaturalWidth(rectSvg)).toBe(813);

    // Caps huge SVG dimensions at 3600px
    expect(measureSvgNaturalWidth(makeSvg(`viewBox="0 0 5000 600"`))).toBe(3600);
  });

  it("measures wide code blocks using scrollWidth + 24px padding", () => {
    const pre = document.createElement("pre");
    Object.defineProperty(pre, "scrollWidth", { value: 980, configurable: true });
    expect(measureWideCodeWidth(pre)).toBe(1004);
  });
});

describe("WideMediaPipeline — Shared Observer, Async Mermaid, Exclusions & Zoom", () => {
  it("reuses BreakoutLayoutManager without creating extra ResizeObservers, skips nested/.print, handles async SVG, and gates wide code", async () => {
    let roConstructCount = 0;
    class CountingRO {
      constructor(_cb: ResizeObserverCallback) {
        roConstructCount++;
      }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }

    const origRO = globalThis.ResizeObserver;
    const origRAF = globalThis.requestAnimationFrame;
    globalThis.ResizeObserver = CountingRO as unknown as typeof ResizeObserver;
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    }) as typeof requestAnimationFrame;

    try {
      const pane = document.createElement("div");
      pane.className = "markdown-preview-view";
      const prose = document.createElement("div");
      prose.className = "markdown-preview-sizer";
      pane.getBoundingClientRect = () =>
        ({ left: 0, right: 1440, width: 1440, top: 0, bottom: 900, height: 900 } as DOMRect);
      prose.getBoundingClientRect = () =>
        ({ left: 370, right: 1070, width: 700, top: 0, bottom: 900, height: 900 } as DOMRect);

      prose.innerHTML =
        `<div class="el-h2"><h2>系统架构图</h2></div>` +
        `<div class="block-language-mermaid" id="top-mermaid"><div class="mermaid"><svg viewBox="0 0 1200 400"></svg></div></div>` +
        `<div class="block-language-mermaid" id="async-mermaid"><div class="mermaid"></div></div>` +
        `<div class="callout"><div class="block-language-mermaid" id="nested-mermaid"><div class="mermaid"><svg viewBox="0 0 1200 400"></svg></div></div></div>` +
        `<div class="print"><div class="block-language-mermaid" id="print-mermaid"><div class="mermaid"><svg viewBox="0 0 1200 400"></svg></div></div></div>` +
        `<div class="el-pre" id="code-wrap"><pre id="wide-pre"><code>const longLine = true;</code></pre></div>`;

      const widePre = prose.querySelector("#wide-pre") as HTMLElement;
      Object.defineProperty(widePre, "scrollWidth", { value: 1100, configurable: true });

      const settings = { ...DEFAULT_SETTINGS, enableWideCodeBreakout: false };
      const manager = new BreakoutLayoutManager({
        getEdgeGutterPx: () => 28,
        getMaxBreakoutWidthPx: () => 1440,
      });
      const onZoomSvg = vi.fn();
      const media = new WideMediaPipeline({
        breakoutManager: manager,
        getSettings: () => settings,
        getBreakoutEnabled: () => true,
        onZoomSvg,
      });

      const dispose = media.processReadingSubtree(prose, pane, prose, pane);

      // Only 1 ResizeObserver created across the whole leaf!
      expect(roConstructCount).toBe(1);

      const topMermaid = prose.querySelector("#top-mermaid") as HTMLElement;
      const asyncMermaid = prose.querySelector("#async-mermaid") as HTMLElement;
      const nestedMermaid = prose.querySelector("#nested-mermaid") as HTMLElement;
      const printMermaid = prose.querySelector("#print-mermaid") as HTMLElement;
      const codeWrap = prose.querySelector("#code-wrap") as HTMLElement;

      expect(topMermaid.classList.contains("rmd-media-host")).toBe(true);
      expect(topMermaid.classList.contains("rmd-breakout-active")).toBe(true);
      expect(topMermaid.style.getPropertyValue("--rmd-breakout-width")).toBe("1200px");
      expect(topMermaid.style.getPropertyValue("--rmd-breakout-margin-left")).toBe("-250px");

      // Nested & print excluded
      expect(nestedMermaid.classList.contains("rmd-media-host")).toBe(false);
      expect(printMermaid.classList.contains("rmd-media-host")).toBe(false);

      // Wide code disabled by default
      expect(codeWrap.classList.contains("rmd-wide-code-host")).toBe(false);

      // Click & Enter trigger zoom callback with resolved heading title
      const topSvg = topMermaid.querySelector("svg") as unknown as SVGSVGElement;
      expect(topSvg.classList.contains("rmd-mermaid-zoomable")).toBe(true);
      topSvg.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(onZoomSvg).toHaveBeenCalledWith(topSvg, "系统架构图");

      // Async Mermaid mounts SVG later -> auto-registered via one-shot observer
      const asyncContainer = asyncMermaid.querySelector(".mermaid") as HTMLElement;
      asyncContainer.innerHTML = `<svg viewBox="0 0 1100 300"></svg>`;
      await Promise.resolve();
      expect(asyncMermaid.classList.contains("rmd-media-host")).toBe(true);
      expect(asyncMermaid.style.getPropertyValue("--rmd-breakout-width")).toBe("1100px");

      // Still only 1 ResizeObserver!
      expect(roConstructCount).toBe(1);

      // Enable wide code breakout and re-scan
      settings.enableWideCodeBreakout = true;
      const disposeCode = media.processReadingSubtree(prose, pane, prose, pane);
      expect(codeWrap.classList.contains("rmd-wide-code-host")).toBe(true);
      expect(codeWrap.style.getPropertyValue("--rmd-breakout-width")).toBe("1124px");

      disposeCode();
      dispose();
      expect(topMermaid.classList.contains("rmd-media-host")).toBe(false);
      expect(topMermaid.classList.contains("rmd-breakout-active")).toBe(false);
      expect(topSvg.classList.contains("rmd-mermaid-zoomable")).toBe(false);
      expect(codeWrap.classList.contains("rmd-wide-code-host")).toBe(false);
    } finally {
      globalThis.ResizeObserver = origRO;
      globalThis.requestAnimationFrame = origRAF;
    }
  });

  it("handles real Obsidian Reading View div.el-pre > pre.language-mermaid -> div.mermaid > svg async swap, re-render, and breakout-off zoom", async () => {
    const origRO = globalThis.ResizeObserver;
    const origRAF = globalThis.requestAnimationFrame;
    globalThis.ResizeObserver = class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    } as unknown as typeof ResizeObserver;
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    }) as typeof requestAnimationFrame;

    try {
      const pane = document.createElement("div");
      pane.className = "markdown-preview-view";
      const prose = document.createElement("div");
      prose.className = "markdown-preview-sizer";
      pane.getBoundingClientRect = () =>
        ({ left: 0, right: 1440, width: 1440, top: 0, bottom: 900, height: 900 } as DOMRect);
      prose.getBoundingClientRect = () =>
        ({ left: 370, right: 1070, width: 700, top: 0, bottom: 900, height: 900 } as DOMRect);
      prose.innerHTML =
        `<div class="el-h2"><h2>真实流程</h2></div>` +
        `<div class="el-pre" id="real-el-pre"><pre class="language-mermaid"><code class="language-mermaid">graph LR; A-->B;</code><button class="copy-code-button" type="button"><svg class="svg-icon lucide-copy" viewBox="0 0 24 24" width="16" height="16"></svg></button></pre></div>`;
      pane.appendChild(prose);

      const settings = {
        ...DEFAULT_SETTINGS,
        enableWideMermaidBreakout: false,
        enableTableFullscreenModal: true,
        enableWideCodeBreakout: true,
      };
      const manager = new BreakoutLayoutManager({
        getEdgeGutterPx: () => 28,
        getMaxBreakoutWidthPx: () => 1440,
      });
      const onZoomSvg = vi.fn();
      const media = new WideMediaPipeline({
        breakoutManager: manager,
        getSettings: () => settings,
        getBreakoutEnabled: () => true,
        onZoomSvg,
      });

      const dispose = media.processReadingSubtree(prose, pane, prose, pane);
      const elPre = prose.querySelector("#real-el-pre") as HTMLElement;

      // Before async Mermaid swap: no wide-code hijacking, no broken pill
      expect(elPre.classList.contains("rmd-wide-code-host")).toBe(false);
      expect(elPre.querySelector(".rmd-mermaid-actions")).toBeNull();

      // Obsidian swaps <pre class="language-mermaid"> -> <div class="mermaid"><svg>
      elPre.innerHTML = `<div class="mermaid"><svg id="svg-v1" viewBox="0 0 1160 320"></svg></div>`;
      await Promise.resolve();

      expect(elPre.classList.contains("rmd-mermaid-host")).toBe(true);
      expect(elPre.classList.contains("rmd-media-host")).toBe(true);
      // Breakout disabled via setting, yet fullscreen pill & zoom still work!
      expect(elPre.classList.contains("rmd-breakout-active")).toBe(false);

      const expandBtn = elPre.querySelector(".rmd-mermaid-actions .rmd-btn-expand") as HTMLButtonElement;
      expect(expandBtn).not.toBeNull();
      expect(expandBtn.textContent).toBe("⤢");
      const svgV1 = elPre.querySelector("#svg-v1") as unknown as SVGSVGElement;
      expandBtn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      expect(onZoomSvg).toHaveBeenCalledTimes(1);
      expect(onZoomSvg).toHaveBeenCalledWith(svgV1, "真实流程");

      // Simulate Mermaid re-render replacing SVG inside div.el-pre
      const mWrap = elPre.querySelector(".mermaid") as HTMLElement;
      mWrap.innerHTML = `<svg id="svg-v2" viewBox="0 0 1240 360"></svg>`;
      await Promise.resolve();
      const svgV2 = elPre.querySelector("#svg-v2") as unknown as SVGSVGElement;
      expect(svgV2.classList.contains("rmd-mermaid-zoomable")).toBe(true);
      expandBtn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      expect(onZoomSvg).toHaveBeenLastCalledWith(svgV2, "真实流程");
      expect(elPre.querySelectorAll(".rmd-mermaid-actions").length).toBe(1);

      dispose();
      expect(elPre.querySelector(".rmd-mermaid-actions")).toBeNull();
      expect(elPre.classList.contains("rmd-mermaid-host")).toBe(false);
    } finally {
      globalThis.ResizeObserver = origRO;
      globalThis.requestAnimationFrame = origRAF;
    }
  });

  it("enhances dynamic Live Preview .cm-embed-block.cm-lang-mermaid > .mermaid and stops event propagation on [⤢]", async () => {
    const origRO = globalThis.ResizeObserver;
    const origRAF = globalThis.requestAnimationFrame;
    globalThis.ResizeObserver = class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    } as unknown as typeof ResizeObserver;
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    }) as typeof requestAnimationFrame;

    try {
      const scroller = document.createElement("div");
      scroller.className = "cm-scroller";
      const content = document.createElement("div");
      content.className = "cm-content";
      scroller.appendChild(content);
      document.body.appendChild(scroller);
      scroller.getBoundingClientRect = () =>
        ({ left: 0, right: 1440, width: 1440, top: 0, bottom: 900, height: 900 } as DOMRect);
      content.getBoundingClientRect = () =>
        ({ left: 370, right: 1070, width: 700, top: 0, bottom: 900, height: 900 } as DOMRect);

      const manager = new BreakoutLayoutManager({
        getEdgeGutterPx: () => 28,
        getMaxBreakoutWidthPx: () => 1440,
      });
      const onZoomSvg = vi.fn();
      const media = new WideMediaPipeline({
        breakoutManager: manager,
        getSettings: () => ({ ...DEFAULT_SETTINGS }),
        getBreakoutEnabled: () => true,
        onZoomSvg,
      });

      const dispose = media.processLivePreviewPane(scroller, content, scroller);

      // Dynamically mount a CM6 Mermaid embed block as user scrolls (with Lucide icon BEFORE .mermaid)
      const embed = document.createElement("div");
      embed.className = "cm-embed-block markdown-rendered cm-lang-mermaid";
      embed.innerHTML =
        `<div class="edit-block-button"><svg class="svg-icon lucide-code-2" viewBox="0 0 24 24" width="14" height="14"></svg></div>` +
        `<div class="mermaid"><svg id="lp-svg" viewBox="0 0 1120 260"></svg></div>`;
      content.appendChild(embed);
      await Promise.resolve();

      // Also mount a transcluded .cm-embed-block.markdown-embed containing two Mermaid diagrams
      const transclude = document.createElement("div");
      transclude.className = "cm-embed-block markdown-embed";
      transclude.innerHTML =
        `<div class="el-pre" id="tx-1"><div class="mermaid"><svg id="tx-svg-1" viewBox="0 0 900 200"></svg></div></div>` +
        `<div class="el-pre" id="tx-2"><div class="mermaid"><svg id="tx-svg-2" viewBox="0 0 900 200"></svg></div></div>`;
      content.appendChild(transclude);
      await Promise.resolve();

      expect(transclude.classList.contains("rmd-mermaid-host")).toBe(false);
      expect(transclude.querySelector("#tx-1")?.classList.contains("rmd-mermaid-host")).toBe(true);
      expect(transclude.querySelector("#tx-2")?.classList.contains("rmd-mermaid-host")).toBe(true);
      expect(transclude.querySelector("#tx-1")?.classList.contains("rmd-breakout-active")).toBe(false);

      expect(embed.classList.contains("rmd-mermaid-host")).toBe(true);
      expect(embed.classList.contains("rmd-media-host")).toBe(true);
      expect(embed.classList.contains("rmd-breakout-active")).toBe(true);

      const lpBtn = embed.querySelector(".rmd-mermaid-actions .rmd-btn-expand") as HTMLButtonElement;
      expect(lpBtn).not.toBeNull();

      // Ensure mousedown / pointerdown / click NEVER bubble to CM6 embed block
      const bubbled = { mousedown: 0, click: 0 };
      embed.addEventListener("mousedown", () => { bubbled.mousedown++; });
      embed.addEventListener("click", () => { bubbled.click++; });

      const md = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
      lpBtn.dispatchEvent(md);
      const ck = new MouseEvent("click", { bubbles: true, cancelable: true });
      lpBtn.dispatchEvent(ck);

      expect(md.defaultPrevented).toBe(true);
      expect(ck.defaultPrevented).toBe(true);
      expect(bubbled).toEqual({ mousedown: 0, click: 0 });

      const lpSvg = embed.querySelector("#lp-svg") as unknown as SVGSVGElement;
      const editIcon = embed.querySelector(".edit-block-button svg") as unknown as SVGSVGElement;
      expect(onZoomSvg).toHaveBeenCalledTimes(1);
      expect(onZoomSvg).toHaveBeenCalledWith(lpSvg, "图表检视");
      expect(onZoomSvg).not.toHaveBeenCalledWith(editIcon, expect.anything());
      // LP SVG body itself stays unintercepted for native CM6 click-to-edit
      expect(lpSvg.classList.contains("rmd-mermaid-zoomable")).toBe(false);

      dispose();
      document.body.removeChild(scroller);
    } finally {
      globalThis.ResizeObserver = origRO;
      globalThis.requestAnimationFrame = origRAF;
    }
  });

  it("mounts [⤢] fullscreen pill on nested .callout .mermaid without breaking out", () => {
    const origRO = globalThis.ResizeObserver;
    const origRAF = globalThis.requestAnimationFrame;
    globalThis.ResizeObserver = class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    } as unknown as typeof ResizeObserver;
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    }) as typeof requestAnimationFrame;

    try {
      const pane = document.createElement("div");
      pane.className = "markdown-preview-view";
      const prose = document.createElement("div");
      prose.className = "markdown-preview-sizer";
      pane.getBoundingClientRect = () =>
        ({ left: 0, right: 1440, width: 1440, top: 0, bottom: 900, height: 900 } as DOMRect);
      prose.getBoundingClientRect = () =>
        ({ left: 370, right: 1070, width: 700, top: 0, bottom: 900, height: 900 } as DOMRect);
      prose.innerHTML =
        `<div class="callout"><div class="el-pre" id="callout-mermaid"><div class="mermaid"><svg id="nested-svg" viewBox="0 0 1200 240"></svg></div></div></div>`;
      pane.appendChild(prose);

      const manager = new BreakoutLayoutManager({
        getEdgeGutterPx: () => 28,
        getMaxBreakoutWidthPx: () => 1440,
      });
      const onZoomSvg = vi.fn();
      const media = new WideMediaPipeline({
        breakoutManager: manager,
        getSettings: () => ({ ...DEFAULT_SETTINGS }),
        getBreakoutEnabled: () => true,
        onZoomSvg,
      });

      const dispose = media.processReadingSubtree(prose, pane, prose, pane);
      const host = prose.querySelector("#callout-mermaid") as HTMLElement;
      expect(host.classList.contains("rmd-mermaid-host")).toBe(true);
      expect(host.classList.contains("rmd-media-host")).toBe(false);
      expect(host.classList.contains("rmd-breakout-active")).toBe(false);
      expect(host.style.getPropertyValue("--rmd-breakout-margin-left")).toBe("");

      const btn = host.querySelector(".rmd-mermaid-actions .rmd-btn-expand") as HTMLButtonElement;
      expect(btn).not.toBeNull();
      btn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      expect(onZoomSvg).toHaveBeenCalledWith(host.querySelector("#nested-svg"), "图表检视");

      dispose();
    } finally {
      globalThis.ResizeObserver = origRO;
      globalThis.requestAnimationFrame = origRAF;
    }
  });
});

describe("DiagramZoomModal — [0.15, 6.0] Bounds, 1:1, Cursor-Centered Wheel & Keyboard", () => {
  it("supports 15%-600% bounds, 1:1/fit controls, cursor-centered wheel zoom, arrow pan, and listener cleanup", () => {
    const origRAF = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    }) as typeof requestAnimationFrame;

    try {
      const svg = makeSvg(`viewBox="0 0 4000 1000" width="100%" style="max-width: 4000px;"`);
      const modal = new DiagramZoomModal({} as App, svg, "超宽架构图");
      modal.open();

      const readout = modal.contentEl.querySelector(".rmd-zoom-readout") as HTMLElement;
      const stage = modal.contentEl.querySelector(".rmd-mermaid-stage") as HTMLElement;
      const canvas = modal.contentEl.querySelector(".rmd-mermaid-canvas") as HTMLElement;
      const cloned = canvas.querySelector("svg") as unknown as SVGSVGElement;
      expect(cloned.getAttribute("width")).toBe("4000");
      expect(cloned.getAttribute("height")).toBe("1000");
      expect(cloned.style.width).toBe("4000px");
      expect(cloned.style.height).toBe("1000px");

      stage.getBoundingClientRect = () =>
        ({ left: 0, top: 0, width: 1048, height: 648, right: 1048, bottom: 648 } as DOMRect);

      const zoomInBtn = modal.contentEl.querySelector('button[aria-label="放大图表"]') as HTMLButtonElement;
      const zoomOutBtn = modal.contentEl.querySelector('button[aria-label="缩小图表"]') as HTMLButtonElement;
      const actualBtn = modal.contentEl.querySelector('button[aria-label="实际大小 (100%)"]') as HTMLButtonElement;
      const fitBtn = modal.contentEl.querySelector('button[aria-label="适应窗口大小"]') as HTMLButtonElement;

      // Ultra-wide 4000px SVG fits at 25% (1000 / 4000) — below old 50% floor!
      fitBtn.click();
      expect(readout.textContent).toBe("25%");

      // Zoom out floors strictly at 15%
      for (let i = 0; i < 12; i++) zoomOutBtn.click();
      expect(readout.textContent).toBe("15%");

      // 1:1 resets cleanly to 100% and origin
      actualBtn.click();
      expect(readout.textContent).toBe("100%");
      expect(canvas.style.transform).toContain("translate(0px, 0px) scale(1)");

      // Zoom in caps strictly at 600%
      for (let i = 0; i < 20; i++) zoomInBtn.click();
      expect(readout.textContent).toBe("600%");

      // Reset to 1:1 and verify cursor-centered wheel zoom at (+200, +100) from center (524, 324)
      actualBtn.click();
      const wheel = new WheelEvent("wheel", {
        deltaY: -100,
        clientX: 724,
        clientY: 424,
        bubbles: true,
        cancelable: true,
      });
      stage.dispatchEvent(wheel);
      expect(readout.textContent).toBe("115%");
      expect(canvas.style.transform).toContain("translate(-30px, -15px) scale(1.15)");

      // Keyboard shortcuts: 1 (1:1), ArrowRight (pan -60px), 0 (fit)
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "1", cancelable: true }));
      expect(readout.textContent).toBe("100%");
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", cancelable: true }));
      expect(canvas.style.transform).toContain("translate(-60px, 0px) scale(1)");
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "0", cancelable: true }));
      expect(readout.textContent).toBe("25%");
      expect(canvas.style.transform).toContain("translate(0px, 0px)");

      // Close removes listeners & clears DOM
      modal.close();
      expect(modal.contentEl.childNodes.length).toBe(0);
    } finally {
      globalThis.requestAnimationFrame = origRAF;
    }
  });
});
