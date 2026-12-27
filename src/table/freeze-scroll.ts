import type { FreezeViewportDecision, ScrollBranchMode } from "../types";
import { syncStickySeamAnchor } from "./column-resizer";

const OVERFLOW_THRESHOLD_PX = 2;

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

function inferScrollBranch(hostEl: HTMLElement): ScrollBranchMode {
  if (hostEl.classList.contains("rmd-scroll-2d")) return "scroll-2d";
  if (hostEl.classList.contains("rmd-scroll-x")) return "scroll-x";
  return "none";
}

/**
 * Applies T3 3-branch scroll classes and sticky header / first-column state in O(1) class toggles.
 */
export function applyFreezeAndScrollState(
  hostEl: HTMLElement,
  tableEl: HTMLTableElement,
  freeze: FreezeViewportDecision
): void {
  hostEl.classList.toggle("rmd-scroll-none", freeze.scrollBranch === "none");
  hostEl.classList.toggle("rmd-scroll-x", freeze.scrollBranch === "scroll-x");
  hostEl.classList.toggle("rmd-scroll-2d", freeze.scrollBranch === "scroll-2d");
  hostEl.classList.toggle("rmd-sticky-head", freeze.stickyHeader);
  hostEl.classList.toggle("rmd-has-sticky-col", freeze.stickyFirstCol);

  const rows = tableEl.rows;
  for (let i = 0; i < rows.length; i++) {
    const firstCell = rows[i].cells[0];
    if (firstCell) {
      firstCell.classList.toggle("rmd-sticky-col", freeze.stickyFirstCol);
    }
  }

  if (freeze.stickyFirstCol) {
    const headerFirstCell = rows[0] ? rows[0].cells[0] : undefined;
    const measuredWidth =
      headerFirstCell && typeof headerFirstCell.getBoundingClientRect === "function"
        ? Math.round(headerFirstCell.getBoundingClientRect().width)
        : 0;
    const colWidthPx =
      measuredWidth > 0 ? measuredWidth : freeze.stickyFirstColWidthPx;
    if (colWidthPx > 0) {
      hostEl.style.setProperty("--rmd-sticky-col-w", `${colWidthPx}px`);
    } else {
      hostEl.style.removeProperty("--rmd-sticky-col-w");
    }
  } else {
    hostEl.style.removeProperty("--rmd-sticky-col-w");
  }
  syncStickySeamAnchor(tableEl, freeze.stickyFirstCol);
}

/**
 * Updates T5 left/right horizontal overflow shadow classes on the non-scrolling outer host.
 */
export function updateOverflowShadows(
  hostEl: HTMLElement,
  scrollEl: HTMLElement,
  enabled: boolean,
  scrollBranch?: ScrollBranchMode
): void {
  const branch =
    scrollBranch !== undefined ? scrollBranch : inferScrollBranch(hostEl);
  if (!enabled || branch === "none") {
    hostEl.classList.remove("rmd-has-overflow-left");
    hostEl.classList.remove("rmd-has-overflow-right");
    return;
  }

  const hasLeft = scrollEl.scrollLeft > OVERFLOW_THRESHOLD_PX;
  const hasRight =
    scrollEl.scrollLeft + scrollEl.clientWidth <
    scrollEl.scrollWidth - OVERFLOW_THRESHOLD_PX;

  hostEl.classList.toggle("rmd-has-overflow-left", hasLeft);
  hostEl.classList.toggle("rmd-has-overflow-right", hasRight);
}

/**
 * Attaches a passive rAF-throttled scroll listener to drive T5 overflow shadows; returns dispose().
 */
export function attachOverflowShadowListener(
  hostEl: HTMLElement,
  scrollEl: HTMLElement,
  isEnabled: () => boolean
): () => void {
  let rafId: number | null = null;

  const onScroll = (): void => {
    if (rafId !== null) return;
    let firedSync = false;
    const id = scheduleRaf(() => {
      firedSync = true;
      rafId = null;
      updateOverflowShadows(hostEl, scrollEl, isEnabled());
    });
    if (!firedSync) {
      rafId = id;
    }
  };

  scrollEl.addEventListener("scroll", onScroll, { passive: true });
  updateOverflowShadows(hostEl, scrollEl, isEnabled());

  return (): void => {
    scrollEl.removeEventListener("scroll", onScroll);
    if (rafId !== null) {
      cancelRaf(rafId);
      rafId = null;
    }
    hostEl.classList.remove("rmd-has-overflow-left");
    hostEl.classList.remove("rmd-has-overflow-right");
  };
}
