import {
  HARD_EXCLUDED_TABLE_SELECTOR,
  NESTED_BREAKOUT_BLOCKLIST_SELECTOR,
} from "../constants";
import type { BreakoutLayoutManager } from "../table/breakout";
import type { PipelineMode, ReadableMdSettings } from "../types";

const MAX_SVG_WIDTH_PX = 3600;
const WIDE_CODE_PADDING_PX = 24;
const DEFAULT_DIAGRAM_TITLE = "图表检视";
const CODE_EXCLUDED_SELECTOR =
  ".block-language-mermaid, .block-language-dataview, " +
  HARD_EXCLUDED_TABLE_SELECTOR;

const PX_ONLY_RE = /^\s*(\d+(?:\.\d+)?)\s*(?:px)?\s*$/i;
const MAX_WIDTH_STYLE_RE = /max-width\s*:\s*(\d+(?:\.\d+)?)\s*px/i;
const HEADING_TAG_RE = /^H[1-6]$/i;

function parsePositivePx(raw: string | null | undefined): number {
  if (!raw) return 0;
  const match = PX_ONLY_RE.exec(raw);
  if (!match) return 0;
  const val = Number(match[1]);
  return Number.isFinite(val) && val > 0 ? val : 0;
}

function parseViewBoxWidth(viewBox: string | null): number {
  if (!viewBox) return 0;
  const parts = viewBox.trim().split(/[\s,]+/);
  if (parts.length !== 4) return 0;
  const w = Number(parts[2]);
  return Number.isFinite(w) && w > 0 ? w : 0;
}

function parseStyleMaxWidthPx(svg: SVGSVGElement): number {
  const inlineMax = parsePositivePx(svg.style ? svg.style.maxWidth : null);
  if (inlineMax > 0) return inlineMax;
  const rawStyle = svg.getAttribute("style");
  if (!rawStyle) return 0;
  const match = MAX_WIDTH_STYLE_RE.exec(rawStyle);
  if (!match) return 0;
  const val = Number(match[1]);
  return Number.isFinite(val) && val > 0 ? val : 0;
}

/**
 * Measures natural SVG width for M1 breakout:
 * 1) viewBox width -> 2) numeric width attr (ignores %) -> 3) Mermaid style="max-width: Npx" -> 4) getBoundingClientRect().width
 */
export function measureSvgNaturalWidth(svg: SVGSVGElement): number {
  let width = parseViewBoxWidth(svg.getAttribute("viewBox"));
  if (width <= 0) {
    width = parsePositivePx(svg.getAttribute("width"));
  }
  if (width <= 0) {
    width = parseStyleMaxWidthPx(svg);
  }
  if (width <= 0 && typeof svg.getBoundingClientRect === "function") {
    const rectW = svg.getBoundingClientRect().width;
    if (Number.isFinite(rectW) && rectW > 0) {
      width = rectW;
    }
  }
  if (width <= 0) return 0;
  return Math.ceil(Math.min(width, MAX_SVG_WIDTH_PX));
}

export function measureWideCodeWidth(preEl: HTMLElement): number {
  const scrollW = preEl.scrollWidth;
  if (typeof scrollW === "number" && Number.isFinite(scrollW) && scrollW > 0) {
    return Math.ceil(Math.min(scrollW + WIDE_CODE_PADDING_PX, MAX_SVG_WIDTH_PX));
  }
  return 0;
}

function findHeadingInside(el: Element): string | null {
  if (HEADING_TAG_RE.test(el.tagName)) {
    const text = (el.textContent || "").trim();
    return text || null;
  }
  const headings = el.querySelectorAll("h1, h2, h3, h4, h5, h6");
  if (headings.length > 0) {
    const text = (headings[headings.length - 1].textContent || "").trim();
    return text || null;
  }
  return null;
}

function resolveDiagramTitle(host: HTMLElement): string {
  let cursor: HTMLElement | null = host;
  for (let depth = 0; depth < 3 && cursor; depth++) {
    let sibling = cursor.previousElementSibling;
    while (sibling) {
      const found = findHeadingInside(sibling);
      if (found) return found;
      sibling = sibling.previousElementSibling;
    }
    cursor = cursor.parentElement;
  }
  return DEFAULT_DIAGRAM_TITLE;
}

function isExcludedMediaHost(host: HTMLElement): boolean {
  return Boolean(
    host.closest(NESTED_BREAKOUT_BLOCKLIST_SELECTOR) ||
      host.closest(".print") ||
      host.closest(HARD_EXCLUDED_TABLE_SELECTOR)
  );
}

function collectMatchingElements(root: HTMLElement, selector: string): HTMLElement[] {
  const out: HTMLElement[] = [];
  if (root.matches(selector)) {
    out.push(root);
  }
  const found = root.querySelectorAll(selector);
  for (let i = 0; i < found.length; i++) {
    out.push(found[i] as HTMLElement);
  }
  return out;
}

export interface WideMediaPipelineOptions {
  breakoutManager: BreakoutLayoutManager;
  getSettings: () => ReadableMdSettings;
  getBreakoutEnabled: () => boolean;
  onZoomSvg?: (svg: SVGSVGElement, title: string) => void;
  onInterceptSvgClick?: (
    svg: SVGSVGElement,
    title: string,
    ev?: Event
  ) => boolean;
}

interface MediaRegistration {
  paneEl: HTMLElement;
  dispose: () => void;
}

/**
 * M1 Mermaid/SVG & optional wide code breakout pipeline.
 * Reuses Phase 1's single-leaf BreakoutLayoutManager (zero duplicate ResizeObserver).
 */
export class WideMediaPipeline {
  private readonly options: WideMediaPipelineOptions;
  private readonly registrations = new Map<HTMLElement, MediaRegistration>();

  constructor(options: WideMediaPipelineOptions) {
    this.options = options;
  }

  processReadingSubtree(
    el: HTMLElement,
    paneEl: HTMLElement,
    proseEl: HTMLElement,
    viewContainerEl: HTMLElement
  ): () => void {
    return this.scanSubtree(el, paneEl, proseEl, viewContainerEl, "reading");
  }

  processLivePreviewPane(
    paneEl: HTMLElement,
    proseEl: HTMLElement,
    viewContainerEl: HTMLElement
  ): () => void {
    return this.scanSubtree(
      proseEl,
      paneEl,
      proseEl,
      viewContainerEl,
      "live-preview"
    );
  }

  unregisterHost(hostEl: HTMLElement): void {
    const reg = this.registrations.get(hostEl);
    if (!reg) return;
    this.registrations.delete(hostEl);
    reg.dispose();
  }

  destroy(): void {
    const entries = Array.from(this.registrations.values());
    this.registrations.clear();
    for (let i = 0; i < entries.length; i++) {
      entries[i].dispose();
    }
  }

  private scanSubtree(
    root: HTMLElement,
    paneEl: HTMLElement,
    proseEl: HTMLElement,
    viewContainerEl: HTMLElement,
    mode: PipelineMode
  ): () => void {
    const settings = this.options.getSettings();
    const disposers: Array<() => void> = [];

    const hasSvgClickHandler = Boolean(
      this.options.onZoomSvg || this.options.onInterceptSvgClick
    );
    if (
      settings.enableWideMermaidBreakout ||
      (mode === "reading" && hasSvgClickHandler)
    ) {
      const mermaidBlocks = collectMatchingElements(root, ".block-language-mermaid");
      for (let i = 0; i < mermaidBlocks.length; i++) {
        const block = mermaidBlocks[i];
        const targetEl =
          mode === "live-preview"
            ? ((block.closest(".cm-embed-block") as HTMLElement | null) || block)
            : block;
        if (isExcludedMediaHost(targetEl)) continue;
        const dispose = this.registerMermaid(
          targetEl,
          block,
          paneEl,
          proseEl,
          viewContainerEl,
          mode
        );
        disposers.push(dispose);
      }
    }

    if (settings.enableWideCodeBreakout) {
      const preBlocks = collectMatchingElements(root, "pre");
      for (let i = 0; i < preBlocks.length; i++) {
        const pre = preBlocks[i];
        if (pre.closest(CODE_EXCLUDED_SELECTOR) || isExcludedMediaHost(pre)) {
          continue;
        }
        const targetEl =
          mode === "reading" &&
          pre.parentElement &&
          pre.parentElement.classList.contains("el-pre")
            ? pre.parentElement
            : mode === "live-preview"
              ? ((pre.closest(".cm-embed-block") as HTMLElement | null) || pre)
              : pre;
        if (isExcludedMediaHost(targetEl)) continue;
        disposers.push(
          this.registerWideCode(targetEl, pre, paneEl, proseEl, viewContainerEl, mode)
        );
      }
    }

    return (): void => {
      for (let i = 0; i < disposers.length; i++) {
        disposers[i]();
      }
    };
  }

  private registerMermaid(
    targetEl: HTMLElement,
    blockEl: HTMLElement,
    paneEl: HTMLElement,
    proseEl: HTMLElement,
    viewContainerEl: HTMLElement,
    mode: PipelineMode
  ): () => void {
    if (this.registrations.has(targetEl)) {
      return (): void => {
        this.unregisterHost(targetEl);
      };
    }

    let observer: MutationObserver | null = null;
    let boundSvg: SVGSVGElement | null = null;
    let registeredTarget = false;
    let active = true;

    const unbindZoom = (): void => {
      if (!boundSvg) return;
      boundSvg.classList.remove("rmd-mermaid-zoomable");
      boundSvg.removeAttribute("role");
      boundSvg.removeAttribute("tabindex");
      boundSvg.removeAttribute("aria-label");
      boundSvg.removeEventListener("click", onClick);
      boundSvg.removeEventListener("keydown", onKeydown);
      boundSvg = null;
    };

    const onClick = (ev: Event): void => {
      if (!boundSvg) return;
      const title = resolveDiagramTitle(targetEl);
      if (
        this.options.onInterceptSvgClick &&
        this.options.onInterceptSvgClick(boundSvg, title, ev)
      ) {
        return;
      }
      if (this.options.onZoomSvg) {
        this.options.onZoomSvg(boundSvg, title);
      }
    };

    const onKeydown = (ev: Event): void => {
      const ke = ev as KeyboardEvent;
      if (ke.key === "Enter" || ke.key === " ") {
        ke.preventDefault();
        onClick(ev);
      }
    };

    const mountSvg = (svg: SVGSVGElement): void => {
      if (!active) return;
      if (observer) {
        observer.disconnect();
        observer = null;
      }

      targetEl.classList.add("rmd-media-host");
      if (!registeredTarget) {
        registeredTarget = true;
        this.options.breakoutManager.registerTarget(paneEl, {
          targetEl,
          proseEl,
          viewContainerEl,
          pipelineMode: mode,
          isNested: false,
          getContext: () => ({
            desiredWidthPx: measureSvgNaturalWidth(svg),
            tableMinWidthPx: 0,
            bodyRowCount: 0,
            hasSpan: false,
            firstColMinPx: 0,
            breakoutEnabled:
              this.options.getSettings().enableWideMermaidBreakout &&
              this.options.getBreakoutEnabled(),
            stickyHeaderMode: "off",
            tallMatrixRowThreshold:
              this.options.getSettings().tallMatrixRowThreshold,
            stickyFirstColumnOnOverflow: false,
          }),
        });
      }

      if (
        mode === "reading" &&
        (this.options.onZoomSvg || this.options.onInterceptSvgClick) &&
        boundSvg !== svg
      ) {
        unbindZoom();
        boundSvg = svg;
        svg.classList.add("rmd-mermaid-zoomable");
        svg.setAttribute("role", "button");
        svg.setAttribute("tabindex", "0");
        svg.setAttribute("aria-label", "放大检视图表");
        svg.addEventListener("click", onClick);
        svg.addEventListener("keydown", onKeydown);
      }
    };

    const initialSvg = blockEl.querySelector("svg") as SVGSVGElement | null;
    if (initialSvg) {
      mountSvg(initialSvg);
    } else if (typeof MutationObserver !== "undefined") {
      observer = new MutationObserver(() => {
        const asyncSvg = blockEl.querySelector("svg") as SVGSVGElement | null;
        if (asyncSvg) {
          mountSvg(asyncSvg);
        }
      });
      observer.observe(blockEl, { childList: true, subtree: true });
    }

    const dispose = (): void => {
      active = false;
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      unbindZoom();
      targetEl.classList.remove("rmd-media-host");
      if (registeredTarget) {
        registeredTarget = false;
        this.options.breakoutManager.unregisterTarget(paneEl, targetEl);
      }
    };

    this.registrations.set(targetEl, { paneEl, dispose });
    return (): void => {
      this.unregisterHost(targetEl);
    };
  }

  private registerWideCode(
    targetEl: HTMLElement,
    preEl: HTMLElement,
    paneEl: HTMLElement,
    proseEl: HTMLElement,
    viewContainerEl: HTMLElement,
    mode: PipelineMode
  ): () => void {
    if (this.registrations.has(targetEl)) {
      return (): void => {
        this.unregisterHost(targetEl);
      };
    }

    targetEl.classList.add("rmd-media-host");
    targetEl.classList.add("rmd-wide-code-host");

    this.options.breakoutManager.registerTarget(paneEl, {
      targetEl,
      proseEl,
      viewContainerEl,
      pipelineMode: mode,
      isNested: false,
      getContext: () => ({
        desiredWidthPx: measureWideCodeWidth(preEl),
        tableMinWidthPx: 0,
        bodyRowCount: 0,
        hasSpan: false,
        firstColMinPx: 0,
        breakoutEnabled:
          this.options.getSettings().enableWideCodeBreakout &&
          this.options.getBreakoutEnabled(),
        stickyHeaderMode: "off",
        tallMatrixRowThreshold:
          this.options.getSettings().tallMatrixRowThreshold,
        stickyFirstColumnOnOverflow: false,
      }),
    });

    const dispose = (): void => {
      targetEl.classList.remove("rmd-media-host");
      targetEl.classList.remove("rmd-wide-code-host");
      this.options.breakoutManager.unregisterTarget(paneEl, targetEl);
    };

    this.registrations.set(targetEl, { paneEl, dispose });
    return (): void => {
      this.unregisterHost(targetEl);
    };
  }
}
