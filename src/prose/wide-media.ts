import {
  HARD_EXCLUDED_TABLE_SELECTOR,
  NESTED_BREAKOUT_BLOCKLIST_SELECTOR,
} from "../constants";
import type { BreakoutLayoutManager } from "../table/breakout";
import type { PipelineMode, ReadableMdSettings } from "../types";

const MAX_SVG_WIDTH_PX = 3600;
const WIDE_CODE_PADDING_PX = 24;
const DEFAULT_DIAGRAM_TITLE = "图表检视";
const MERMAID_SELECTOR =
  ".block-language-mermaid, .mermaid, pre.language-mermaid, .cm-embed-block.cm-lang-mermaid";
const CODE_EXCLUDED_SELECTOR =
  ".block-language-mermaid, .mermaid, .cm-lang-mermaid, pre.language-mermaid, .block-language-dataview, " +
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

function isHardExcludedHost(host: HTMLElement): boolean {
  return Boolean(
    host.closest(".print") || host.closest(HARD_EXCLUDED_TABLE_SELECTOR)
  );
}

function isNestedHost(host: HTMLElement): boolean {
  return Boolean(host.closest(NESTED_BREAKOUT_BLOCKLIST_SELECTOR));
}

function isExcludedCodeHost(host: HTMLElement): boolean {
  return isNestedHost(host) || isHardExcludedHost(host);
}

const UI_SVG_EXCLUDE_SELECTOR =
  ".edit-block-button, .copy-code-button, .rmd-hover-actions";

function resolveMermaidTarget(
  block: HTMLElement,
  mode: PipelineMode
): HTMLElement {
  if (mode === "live-preview") {
    return (
      (block.closest(".cm-embed-block.cm-lang-mermaid") as HTMLElement | null) ||
      (block.closest(".cm-embed-block:not(.markdown-embed)") as HTMLElement | null) ||
      (block.closest(".block-language-mermaid") as HTMLElement | null) ||
      (block.closest("div.el-pre") as HTMLElement | null) ||
      block
    );
  }
  return (
    (block.closest(".block-language-mermaid") as HTMLElement | null) ||
    (block.closest("div.el-pre") as HTMLElement | null) ||
    block
  );
}

function isDiagramSvg(svg: Element): svg is SVGSVGElement {
  return (
    !svg.classList.contains("svg-icon") &&
    !svg.closest(UI_SVG_EXCLUDE_SELECTOR)
  );
}

function findMermaidSvg(targetEl: HTMLElement): SVGSVGElement | null {
  const scoped = targetEl.querySelectorAll(
    ".mermaid svg, .block-language-mermaid svg"
  );
  for (let i = 0; i < scoped.length; i++) {
    if (isDiagramSvg(scoped[i])) {
      return scoped[i] as SVGSVGElement;
    }
  }
  if (
    targetEl.classList.contains("mermaid") ||
    targetEl.classList.contains("block-language-mermaid")
  ) {
    const direct = targetEl.querySelectorAll("svg");
    for (let i = 0; i < direct.length; i++) {
      if (isDiagramSvg(direct[i])) {
        return direct[i] as SVGSVGElement;
      }
    }
  }
  return null;
}

function isHoverActionsNode(node: Node): boolean {
  if (typeof Element === "undefined" || !(node instanceof Element)) {
    return false;
  }
  return (
    node.classList.contains("rmd-hover-actions") ||
    Boolean(node.closest(".rmd-hover-actions"))
  );
}

function hasRelevantChildMutation(records: MutationRecord[]): boolean {
  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    for (let j = 0; j < rec.addedNodes.length; j++) {
      const n = rec.addedNodes[j];
      if (n.nodeType === 1 && !isHoverActionsNode(n)) return true;
    }
    for (let j = 0; j < rec.removedNodes.length; j++) {
      const n = rec.removedNodes[j];
      if (n.nodeType === 1 && !isHoverActionsNode(n)) return true;
    }
  }
  return false;
}

function stopAndPrevent(ev: Event): void {
  ev.stopPropagation();
  ev.preventDefault();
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
  private readonly lpObservers = new Map<HTMLElement, MutationObserver>();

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
    const prevObs = this.lpObservers.get(proseEl);
    if (prevObs) {
      prevObs.disconnect();
      this.lpObservers.delete(proseEl);
    }

    const dynamicDisposers: Array<() => void> = [];
    const initialDispose = this.scanSubtree(
      proseEl,
      paneEl,
      proseEl,
      viewContainerEl,
      "live-preview"
    );

    let obs: MutationObserver | null = null;
    if (typeof MutationObserver !== "undefined") {
      let inProgress = false;
      obs = new MutationObserver((records) => {
        if (inProgress) return;
        if (!proseEl.isConnected) {
          if (obs) {
            obs.disconnect();
            if (this.lpObservers.get(proseEl) === obs) {
              this.lpObservers.delete(proseEl);
            }
          }
          return;
        }
        if (!hasRelevantChildMutation(records)) return;
        inProgress = true;
        try {
          this.pruneDetachedForPane(paneEl);
          dynamicDisposers.push(
            this.scanSubtree(
              proseEl,
              paneEl,
              proseEl,
              viewContainerEl,
              "live-preview"
            )
          );
        } finally {
          inProgress = false;
        }
      });
      obs.observe(proseEl, { childList: true, subtree: true });
      this.lpObservers.set(proseEl, obs);
    }

    return (): void => {
      if (obs) {
        obs.disconnect();
        if (this.lpObservers.get(proseEl) === obs) {
          this.lpObservers.delete(proseEl);
        }
        obs = null;
      }
      initialDispose();
      for (let i = 0; i < dynamicDisposers.length; i++) {
        dynamicDisposers[i]();
      }
      dynamicDisposers.length = 0;
    };
  }

  unregisterHost(hostEl: HTMLElement): void {
    const reg = this.registrations.get(hostEl);
    if (!reg) return;
    this.registrations.delete(hostEl);
    reg.dispose();
  }

  destroy(): void {
    this.lpObservers.forEach((obs) => obs.disconnect());
    this.lpObservers.clear();

    const entries = Array.from(this.registrations.values());
    this.registrations.clear();
    for (let i = 0; i < entries.length; i++) {
      entries[i].dispose();
    }
  }

  private pruneDetachedForPane(paneEl: HTMLElement): void {
    const stale: HTMLElement[] = [];
    this.registrations.forEach((reg, host) => {
      if (reg.paneEl === paneEl && !host.isConnected) {
        stale.push(host);
      }
    });
    for (let i = 0; i < stale.length; i++) {
      this.unregisterHost(stale[i]);
    }
  }

  private isZoomEnabled(): boolean {
    const settings = this.options.getSettings();
    return (
      Boolean(this.options.onZoomSvg) &&
      (settings.enableTableFullscreenModal || settings.enableWideMermaidBreakout)
    );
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
    const seenTargets = new Set<HTMLElement>();

    const shouldScanMermaid =
      settings.enableWideMermaidBreakout ||
      this.isZoomEnabled() ||
      (mode === "reading" && Boolean(this.options.onInterceptSvgClick));

    if (shouldScanMermaid) {
      const mermaidBlocks = collectMatchingElements(root, MERMAID_SELECTOR);
      for (let i = 0; i < mermaidBlocks.length; i++) {
        const block = mermaidBlocks[i];
        const targetEl = resolveMermaidTarget(block, mode);
        if (seenTargets.has(targetEl) || this.registrations.has(targetEl)) {
          continue;
        }
        seenTargets.add(targetEl);
        if (isHardExcludedHost(targetEl)) continue;
        disposers.push(
          this.registerMermaid(
            targetEl,
            paneEl,
            proseEl,
            viewContainerEl,
            mode
          )
        );
      }
    }

    if (settings.enableWideCodeBreakout) {
      const preBlocks = collectMatchingElements(root, "pre");
      for (let i = 0; i < preBlocks.length; i++) {
        const pre = preBlocks[i];
        if (pre.closest(CODE_EXCLUDED_SELECTOR) || isExcludedCodeHost(pre)) {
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
        if (isExcludedCodeHost(targetEl) || this.registrations.has(targetEl)) {
          continue;
        }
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
    paneEl: HTMLElement,
    proseEl: HTMLElement,
    viewContainerEl: HTMLElement,
    mode: PipelineMode
  ): () => void {
    const isNested = isNestedHost(targetEl);
    let observer: MutationObserver | null = null;
    let boundSvg: SVGSVGElement | null = null;
    let currentSvg: SVGSVGElement | null = null;
    let pillEl: HTMLElement | null = null;
    let disposePill: Array<() => void> = [];
    let registeredTarget = false;
    let isSelfMut = false;
    let active = true;

    const unbindZoom = (): void => {
      if (!boundSvg) return;
      boundSvg.classList.remove("rmd-mermaid-zoomable");
      boundSvg.removeAttribute("role");
      boundSvg.removeAttribute("tabindex");
      boundSvg.removeAttribute("aria-label");
      boundSvg.removeEventListener("click", onSvgClick);
      boundSvg.removeEventListener("keydown", onSvgKeydown);
      boundSvg = null;
    };

    const unmountPill = (): void => {
      while (disposePill.length > 0) {
        const fn = disposePill.pop();
        if (fn) fn();
      }
      if (pillEl && pillEl.parentNode) {
        pillEl.parentNode.removeChild(pillEl);
      }
      pillEl = null;
    };

    const onSvgClick = (ev: Event): void => {
      if (!boundSvg) return;
      const title = resolveDiagramTitle(targetEl);
      if (
        this.options.onInterceptSvgClick &&
        this.options.onInterceptSvgClick(boundSvg, title, ev)
      ) {
        return;
      }
      if (this.options.onZoomSvg && this.isZoomEnabled()) {
        this.options.onZoomSvg(boundSvg, title);
      }
    };

    const onSvgKeydown = (ev: Event): void => {
      const ke = ev as KeyboardEvent;
      if (ke.key === "Enter" || ke.key === " ") {
        ke.preventDefault();
        onSvgClick(ev);
      }
    };

    const mountPill = (): void => {
      if (!this.isZoomEnabled() || targetEl.closest(".print")) {
        unmountPill();
        return;
      }
      if (pillEl && pillEl.parentElement === targetEl) return;
      unmountPill();

      const pill = document.createElement("div");
      pill.className = "rmd-hover-actions rmd-mermaid-actions";
      pill.setAttribute("role", "toolbar");
      pill.setAttribute("aria-label", "图表快捷操作");

      const expandBtn = document.createElement("button");
      expandBtn.type = "button";
      expandBtn.className = "rmd-hover-btn rmd-btn-expand";
      expandBtn.textContent = "⤢";
      expandBtn.setAttribute("aria-label", "全屏检视图表");
      expandBtn.title = "全屏检视 (Esc 关闭)";

      const onExpandClick = (ev: Event): void => {
        stopAndPrevent(ev);
        if (currentSvg && this.options.onZoomSvg && this.isZoomEnabled()) {
          this.options.onZoomSvg(currentSvg, resolveDiagramTitle(targetEl));
        }
      };

      const bindGuard = (el: HTMLElement, evt: string): void => {
        el.addEventListener(evt, stopAndPrevent);
        disposePill.push(() => el.removeEventListener(evt, stopAndPrevent));
      };
      bindGuard(pill, "mousedown");
      bindGuard(pill, "pointerdown");
      bindGuard(pill, "click");
      bindGuard(expandBtn, "mousedown");
      bindGuard(expandBtn, "pointerdown");
      expandBtn.addEventListener("click", onExpandClick);
      disposePill.push(() => expandBtn.removeEventListener("click", onExpandClick));

      pill.appendChild(expandBtn);
      isSelfMut = true;
      try {
        targetEl.appendChild(pill);
      } finally {
        isSelfMut = false;
      }
      pillEl = pill;
    };

    const mountSvg = (svg: SVGSVGElement): void => {
      if (!active) return;
      currentSvg = svg;

      // Keep .rmd-media-host strictly on non-nested breakout targets;
      // .rmd-mermaid-host enables fullscreen [⤢] pill on both top-level and nested diagrams.
      targetEl.classList.add("rmd-mermaid-host");
      if (!isNested) {
        targetEl.classList.add("rmd-media-host");
      }

      if (!registeredTarget) {
        registeredTarget = true;
        this.options.breakoutManager.registerTarget(paneEl, {
          targetEl,
          proseEl,
          viewContainerEl,
          pipelineMode: mode,
          isNested,
          getContext: () => ({
            desiredWidthPx: currentSvg ? measureSvgNaturalWidth(currentSvg) : 0,
            tableMinWidthPx: 0,
            bodyRowCount: 0,
            hasSpan: false,
            firstColMinPx: 0,
            breakoutEnabled:
              !isNested &&
              this.options.getSettings().enableWideMermaidBreakout &&
              this.options.getBreakoutEnabled(),
            stickyHeaderMode: "off",
            tallMatrixRowThreshold:
              this.options.getSettings().tallMatrixRowThreshold,
            stickyFirstColumnOnOverflow: false,
          }),
        });
      } else {
        this.options.breakoutManager.refreshLeaf(paneEl, false);
      }

      mountPill();

      const canSvgClick =
        mode === "reading" &&
        (this.isZoomEnabled() || Boolean(this.options.onInterceptSvgClick));
      if (canSvgClick && boundSvg !== svg) {
        unbindZoom();
        boundSvg = svg;
        svg.classList.add("rmd-mermaid-zoomable");
        svg.setAttribute("role", "button");
        svg.setAttribute("tabindex", "0");
        svg.setAttribute("aria-label", "放大检视图表");
        svg.addEventListener("click", onSvgClick);
        svg.addEventListener("keydown", onSvgKeydown);
      }
    };

    const initialSvg = findMermaidSvg(targetEl);
    if (initialSvg) {
      mountSvg(initialSvg);
    }

    if (typeof MutationObserver !== "undefined") {
      observer = new MutationObserver(() => {
        if (isSelfMut || !active) return;
        const nextSvg = findMermaidSvg(targetEl);
        if (nextSvg && nextSvg !== currentSvg) {
          mountSvg(nextSvg);
        }
      });
      observer.observe(targetEl, { childList: true, subtree: true });
    }

    const dispose = (): void => {
      active = false;
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      unbindZoom();
      unmountPill();
      targetEl.classList.remove("rmd-media-host", "rmd-mermaid-host");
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
