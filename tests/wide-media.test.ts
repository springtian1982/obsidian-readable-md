import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "../src/constants";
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
});
