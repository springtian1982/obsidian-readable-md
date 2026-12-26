import { describe, expect, it, vi } from "vitest";
import { BreakoutLayoutManager } from "../src/table/breakout";
import {
  applyFreezeAndScrollState,
  attachOverflowShadowListener,
  updateOverflowShadows,
} from "../src/table/freeze-scroll";
import type { FreezeViewportDecision } from "../src/types";

function makeTableFixture(): {
  host: HTMLDivElement;
  scroll: HTMLDivElement;
  table: HTMLTableElement;
} {
  const host = document.createElement("div");
  host.className = "el-table rmd-table-host";
  const scroll = document.createElement("div");
  scroll.className = "rmd-table-scroll";
  const table = document.createElement("table");
  table.innerHTML =
    `<thead><tr><th>对象</th><th>说明</th></tr></thead>` +
    `<tbody><tr><td>A</td><td>Alpha</td></tr><tr><td>B</td><td>Beta</td></tr></tbody>`;
  scroll.appendChild(table);
  host.appendChild(scroll);
  return { host, scroll, table };
}

function mockScrollMetrics(
  el: HTMLElement,
  clientWidth: number,
  scrollWidth: number,
  scrollLeft: number
): void {
  Object.defineProperty(el, "clientWidth", { value: clientWidth, configurable: true });
  Object.defineProperty(el, "scrollWidth", { value: scrollWidth, configurable: true });
  Object.defineProperty(el, "scrollLeft", { value: scrollLeft, writable: true, configurable: true });
}

describe("freeze-scroll — T3 Classes & T5 Overflow Shadows", () => {
  it("toggles mutually exclusive scroll branch classes, sticky first column, and --rmd-sticky-col-w", () => {
    const { host, table } = makeTableFixture();
    const freeze2d: FreezeViewportDecision = {
      scrollBranch: "scroll-2d",
      stickyHeader: true,
      stickyFirstCol: true,
      stickyFirstColWidthPx: 132,
    };

    applyFreezeAndScrollState(host, table, freeze2d);
    expect(host.classList.contains("rmd-scroll-2d")).toBe(true);
    expect(host.classList.contains("rmd-scroll-none")).toBe(false);
    expect(host.classList.contains("rmd-scroll-x")).toBe(false);
    expect(host.classList.contains("rmd-sticky-head")).toBe(true);
    expect(host.classList.contains("rmd-has-sticky-col")).toBe(true);
    expect(host.style.getPropertyValue("--rmd-sticky-col-w")).toBe("132px");
    for (let i = 0; i < table.rows.length; i++) {
      expect(table.rows[i].cells[0].classList.contains("rmd-sticky-col")).toBe(true);
    }

    // Switch back to none -> clears sticky state and variable
    applyFreezeAndScrollState(host, table, {
      scrollBranch: "none",
      stickyHeader: true,
      stickyFirstCol: false,
      stickyFirstColWidthPx: 0,
    });
    expect(host.classList.contains("rmd-scroll-none")).toBe(true);
    expect(host.classList.contains("rmd-scroll-2d")).toBe(false);
    expect(host.classList.contains("rmd-has-sticky-col")).toBe(false);
    expect(host.style.getPropertyValue("--rmd-sticky-col-w")).toBe("");
    for (let i = 0; i < table.rows.length; i++) {
      expect(table.rows[i].cells[0].classList.contains("rmd-sticky-col")).toBe(false);
    }
  });

  it("updates T5 left/right shadow classes across 0 / mid / max scroll and cleans up on dispose", () => {
    const { host, scroll } = makeTableFixture();
    host.classList.add("rmd-scroll-x");
    mockScrollMetrics(scroll, 600, 1000, 0);

    updateOverflowShadows(host, scroll, true);
    expect(host.classList.contains("rmd-has-overflow-left")).toBe(false);
    expect(host.classList.contains("rmd-has-overflow-right")).toBe(true);

    scroll.scrollLeft = 200;
    updateOverflowShadows(host, scroll, true);
    expect(host.classList.contains("rmd-has-overflow-left")).toBe(true);
    expect(host.classList.contains("rmd-has-overflow-right")).toBe(true);

    scroll.scrollLeft = 400;
    updateOverflowShadows(host, scroll, true);
    expect(host.classList.contains("rmd-has-overflow-left")).toBe(true);
    expect(host.classList.contains("rmd-has-overflow-right")).toBe(false);

    // Disabled or scroll-none strips both shadow classes
    updateOverflowShadows(host, scroll, false);
    expect(host.classList.contains("rmd-has-overflow-left")).toBe(false);
    expect(host.classList.contains("rmd-has-overflow-right")).toBe(false);

    const dispose = attachOverflowShadowListener(host, scroll, () => true);
    expect(host.classList.contains("rmd-has-overflow-left")).toBe(true);
    dispose();
    expect(host.classList.contains("rmd-has-overflow-left")).toBe(false);
    expect(host.classList.contains("rmd-has-overflow-right")).toBe(false);
  });
});

describe("BreakoutLayoutManager — Hysteresis, Batching & Cleanup", () => {
  it("applies breakout CSS vars synchronously on refreshLeaf, enforces 2px hysteresis, and clears on unregister", () => {
    let paneWidth = 1440;
    let resizeCallback: (() => void) | null = null;
    const disconnectSpy = vi.fn();

    class FakeResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = () => cb([], this as unknown as ResizeObserver);
      }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {
        disconnectSpy();
      }
    }

    const origRO = globalThis.ResizeObserver;
    const origRAF = globalThis.requestAnimationFrame;
    globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    }) as typeof requestAnimationFrame;

    try {
      const pane = document.createElement("div");
      const prose = document.createElement("div");
      const target = document.createElement("div");
      pane.getBoundingClientRect = () =>
        ({ left: 0, right: paneWidth, width: paneWidth, top: 0, bottom: 800, height: 800 } as DOMRect);
      Object.defineProperty(pane, "clientWidth", {
        get: () => paneWidth,
        configurable: true,
      });
      prose.getBoundingClientRect = () =>
        ({ left: 370, right: 1070, width: 700, top: 0, bottom: 800, height: 800 } as DOMRect);

      const onDecision = vi.fn();
      const mgr = new BreakoutLayoutManager({
        getEdgeGutterPx: () => 28,
        getMaxBreakoutWidthPx: () => 1440,
      });

      mgr.registerTarget(pane, {
        targetEl: target,
        proseEl: prose,
        viewContainerEl: pane,
        pipelineMode: "reading",
        isNested: false,
        getContext: () => ({
          desiredWidthPx: 1000,
          tableMinWidthPx: 880,
          bodyRowCount: 10,
          hasSpan: false,
          firstColMinPx: 120,
          breakoutEnabled: true,
          stickyHeaderMode: "smart",
          tallMatrixRowThreshold: 18,
          stickyFirstColumnOnOverflow: true,
        }),
        onDecision,
      });

      expect(onDecision).toHaveBeenCalledTimes(1);
      expect(target.classList.contains("rmd-breakout-active")).toBe(true);
      expect(target.style.getPropertyValue("--rmd-breakout-width")).toBe("1000px");
      expect(target.style.getPropertyValue("--rmd-breakout-margin-left")).toBe("-150px");

      // 1px resize (< 2px hysteresis) -> ignored
      paneWidth = 1441;
      resizeCallback!();
      expect(onDecision).toHaveBeenCalledTimes(1);

      // 10px resize (>= 2px) -> re-evaluates
      paneWidth = 1450;
      resizeCallback!();
      expect(onDecision).toHaveBeenCalledTimes(2);

      // Unregister cleans styles and disconnects leaf ResizeObserver
      mgr.unregisterTarget(pane, target);
      expect(target.classList.contains("rmd-breakout-active")).toBe(false);
      expect(target.style.getPropertyValue("--rmd-breakout-width")).toBe("");
      expect(disconnectSpy).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.ResizeObserver = origRO;
      globalThis.requestAnimationFrame = origRAF;
    }
  });
});
