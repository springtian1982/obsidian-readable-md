import { RESIZE_HYSTERESIS_PX } from "../constants";
import type {
  BreakoutContextInput,
  BreakoutDecision,
  FreezeViewportDecision,
  NoteBreakoutOverride,
  PaneGeometry,
  PipelineMode,
} from "../types";
import {
  computeBreakoutDecision,
  resolveFreezeViewportDecision,
} from "./breakout-math";

export interface BreakoutTargetEntry {
  targetEl: HTMLElement;
  proseEl: HTMLElement;
  viewContainerEl: HTMLElement;
  pipelineMode: PipelineMode;
  isNested: boolean;
  gutterEl?: HTMLElement | null;
  getContext: () => Omit<BreakoutContextInput, "pipelineMode" | "isNested">;
  onDecision?: (
    decision: BreakoutDecision,
    freeze: FreezeViewportDecision
  ) => void;
}

export interface BreakoutLayoutOptions {
  getEdgeGutterPx: () => number;
  getMaxBreakoutWidthPx: () => number;
  getNoteOverride?: (viewContainerEl: HTMLElement) => NoteBreakoutOverride;
}

interface LeafEntry {
  paneEl: HTMLElement;
  observer: ResizeObserver | null;
  targets: Map<HTMLElement, BreakoutTargetEntry>;
  rafId: number | null;
  pendingForce: boolean;
  lastAppliedPaneWidth: number | null;
  lastPadTop: number | null;
}

interface PendingWrite {
  entry: BreakoutTargetEntry;
  decision: BreakoutDecision;
  freeze: FreezeViewportDecision;
}

function defaultResolveNoteOverride(
  viewContainerEl: HTMLElement
): NoteBreakoutOverride {
  const cl = viewContainerEl.classList;
  if (cl.contains("rmd-no-breakout")) return "no-breakout";
  if (cl.contains("rmd-table-full")) return "table-full";
  return "none";
}

function scheduleRaf(cb: () => void): number {
  if (typeof requestAnimationFrame === "function") {
    return requestAnimationFrame(cb);
  }
  return setTimeout(cb, 0) as unknown as number;
}

function cancelRaf(id: number): void {
  if (typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(id);
    return;
  }
  clearTimeout(id as unknown as ReturnType<typeof setTimeout>);
}

function clearTargetStyles(targetEl: HTMLElement): void {
  targetEl.classList.remove("rmd-breakout-active");
  targetEl.style.removeProperty("--rmd-breakout-width");
  targetEl.style.removeProperty("--rmd-breakout-margin-left");
}

function applyTargetStyles(
  targetEl: HTMLElement,
  decision: BreakoutDecision
): void {
  if (decision.shouldBreakout) {
    targetEl.classList.add("rmd-breakout-active");
    targetEl.style.setProperty(
      "--rmd-breakout-width",
      `${decision.targetWidthPx}px`
    );
    targetEl.style.setProperty(
      "--rmd-breakout-margin-left",
      `${decision.marginLeftPx}px`
    );
  } else {
    clearTargetStyles(targetEl);
  }
}

export class BreakoutLayoutManager {
  private readonly options: BreakoutLayoutOptions;
  private readonly leaves = new Map<HTMLElement, LeafEntry>();

  constructor(options: BreakoutLayoutOptions) {
    this.options = options;
  }

  registerTarget(paneEl: HTMLElement, entry: BreakoutTargetEntry): void {
    let leaf = this.leaves.get(paneEl);
    if (!leaf) {
      leaf = {
        paneEl,
        observer: this.createLeafObserver(paneEl),
        targets: new Map<HTMLElement, BreakoutTargetEntry>(),
        rafId: null,
        pendingForce: false,
        lastAppliedPaneWidth: null,
        lastPadTop: null,
      };
      this.leaves.set(paneEl, leaf);
    }
    leaf.targets.set(entry.targetEl, entry);
    this.scheduleFlush(leaf, true);
  }

  unregisterTarget(paneEl: HTMLElement, targetEl: HTMLElement): void {
    const leaf = this.leaves.get(paneEl);
    if (!leaf) {
      clearTargetStyles(targetEl);
      return;
    }
    leaf.targets.delete(targetEl);
    clearTargetStyles(targetEl);
    if (leaf.targets.size === 0) {
      this.teardownLeaf(leaf);
      this.leaves.delete(paneEl);
    }
  }

  refreshLeaf(paneEl: HTMLElement, sync = false): void {
    const leaf = this.leaves.get(paneEl);
    if (!leaf) return;
    if (sync) {
      if (leaf.rafId !== null) {
        cancelRaf(leaf.rafId);
        leaf.rafId = null;
      }
      leaf.pendingForce = false;
      this.flushLeaf(leaf, true);
      return;
    }
    this.scheduleFlush(leaf, true);
  }

  refreshAll(sync = false): void {
    this.leaves.forEach((leaf) => {
      if (sync) {
        if (leaf.rafId !== null) {
          cancelRaf(leaf.rafId);
          leaf.rafId = null;
        }
        leaf.pendingForce = false;
        this.flushLeaf(leaf, true);
      } else {
        this.scheduleFlush(leaf, true);
      }
    });
  }

  destroy(): void {
    this.leaves.forEach((leaf) => {
      leaf.targets.forEach((entry) => {
        clearTargetStyles(entry.targetEl);
      });
      this.teardownLeaf(leaf);
    });
    this.leaves.clear();
  }

  private createLeafObserver(paneEl: HTMLElement): ResizeObserver | null {
    if (typeof ResizeObserver === "undefined") {
      return null;
    }
    const observer = new ResizeObserver(() => {
      const leaf = this.leaves.get(paneEl);
      if (leaf) {
        this.scheduleFlush(leaf, false);
      }
    });
    observer.observe(paneEl);
    return observer;
  }

  private scheduleFlush(leaf: LeafEntry, force: boolean): void {
    if (force) {
      leaf.pendingForce = true;
    }
    if (leaf.rafId !== null) {
      return;
    }
    let firedSync = false;
    const id = scheduleRaf(() => {
      firedSync = true;
      leaf.rafId = null;
      const shouldForce = leaf.pendingForce;
      leaf.pendingForce = false;
      this.flushLeaf(leaf, shouldForce);
    });
    if (!firedSync) {
      leaf.rafId = id;
    }
  }

  private flushLeaf(leaf: LeafEntry, force: boolean): void {
    if (leaf.targets.size === 0) return;

    // Single read pass for the leaf scroll container & prose columns (P-02)
    const paneRect = leaf.paneEl.getBoundingClientRect();
    const paneClientWidth =
      leaf.paneEl.clientWidth > 0 ? leaf.paneEl.clientWidth : paneRect.width;
    if (paneClientWidth <= 0) {
      return;
    }

    if (
      !force &&
      leaf.lastAppliedPaneWidth !== null &&
      Math.abs(paneClientWidth - leaf.lastAppliedPaneWidth) < RESIZE_HYSTERESIS_PX
    ) {
      return;
    }

    const paneLeft = paneRect.left;
    const paneRight = paneLeft + paneClientWidth;
    const edgeGutterPx = this.options.getEdgeGutterPx();
    const maxBreakoutWidthPx = this.options.getMaxBreakoutWidthPx();
    const resolveOverride =
      this.options.getNoteOverride || defaultResolveNoteOverride;

    const proseRectCache = new Map<HTMLElement, DOMRect>();
    const overrideCache = new Map<HTMLElement, NoteBreakoutOverride>();
    let cachedAutoGutterRight: number | null | undefined;
    let hasReadingTarget = false;
    const writes: PendingWrite[] = [];

    leaf.targets.forEach((entry) => {
      if (entry.pipelineMode === "reading") {
        hasReadingTarget = true;
      }
      let proseRect = proseRectCache.get(entry.proseEl);
      if (!proseRect) {
        proseRect = entry.proseEl.getBoundingClientRect();
        proseRectCache.set(entry.proseEl, proseRect);
      }

      let noteOverride = overrideCache.get(entry.viewContainerEl);
      if (!noteOverride) {
        noteOverride = resolveOverride(entry.viewContainerEl);
        overrideCache.set(entry.viewContainerEl, noteOverride);
      }

      let gutterRight: number | null = null;
      if (entry.pipelineMode === "live-preview") {
        if (entry.gutterEl !== undefined) {
          if (entry.gutterEl) {
            const gRect = entry.gutterEl.getBoundingClientRect();
            gutterRight = gRect.width > 0 ? gRect.right : null;
          }
        } else {
          if (cachedAutoGutterRight === undefined) {
            const gutterNode = leaf.paneEl.querySelector(".cm-gutters");
            if (gutterNode) {
              const gRect = gutterNode.getBoundingClientRect();
              cachedAutoGutterRight = gRect.width > 0 ? gRect.right : null;
            } else {
              cachedAutoGutterRight = null;
            }
          }
          gutterRight = cachedAutoGutterRight;
        }
      }

      const geom: PaneGeometry = {
        paneLeft,
        paneRight,
        proseLeft: proseRect.left,
        proseRight: proseRect.right,
        gutterRight,
        edgeGutterPx,
        maxBreakoutWidthPx,
        noteOverride,
      };

      const partialCtx = entry.getContext();
      const ctx: BreakoutContextInput = {
        desiredWidthPx: partialCtx.desiredWidthPx,
        tableMinWidthPx: partialCtx.tableMinWidthPx,
        bodyRowCount: partialCtx.bodyRowCount,
        hasSpan: partialCtx.hasSpan,
        firstColMinPx: partialCtx.firstColMinPx,
        pipelineMode: entry.pipelineMode,
        isNested: entry.isNested,
        breakoutEnabled: partialCtx.breakoutEnabled,
        stickyHeaderMode: partialCtx.stickyHeaderMode,
        tallMatrixRowThreshold: partialCtx.tallMatrixRowThreshold,
        stickyFirstColumnOnOverflow: partialCtx.stickyFirstColumnOnOverflow,
      };

      const decision = computeBreakoutDecision(geom, ctx);
      const freeze = resolveFreezeViewportDecision(decision.isOverflowingX, ctx);
      writes.push({ entry, decision, freeze });
    });

    const padTop =
      hasReadingTarget && typeof getComputedStyle === "function"
        ? Math.round(parseFloat(getComputedStyle(leaf.paneEl).paddingTop) || 0)
        : 0;

    leaf.lastAppliedPaneWidth = paneClientWidth;

    // Single write pass after all geometry reads complete
    if (hasReadingTarget && padTop !== leaf.lastPadTop) {
      leaf.paneEl.style.setProperty("--rmd-pane-pad-top", `${padTop}px`);
      leaf.lastPadTop = padTop;
    }
    for (let i = 0; i < writes.length; i++) {
      const { entry, decision, freeze } = writes[i];
      applyTargetStyles(entry.targetEl, decision);
      if (entry.onDecision) {
        entry.onDecision(decision, freeze);
      }
    }
  }

  private teardownLeaf(leaf: LeafEntry): void {
    if (leaf.rafId !== null) {
      cancelRaf(leaf.rafId);
      leaf.rafId = null;
    }
    leaf.pendingForce = false;
    if (leaf.observer) {
      leaf.observer.disconnect();
      leaf.observer = null;
    }
    if (leaf.lastPadTop !== null) {
      leaf.paneEl.style.removeProperty("--rmd-pane-pad-top");
      leaf.lastPadTop = null;
    }
  }
}
