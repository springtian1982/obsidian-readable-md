import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DEVICE_PROFILE, DEFAULT_SETTINGS } from "../src/constants";
import { resolveEffectiveConfig } from "../src/storage/settings-schema";
import { BreakoutLayoutManager } from "../src/table/breakout";
import { LivePreviewTablePipeline } from "../src/table/live-preview-pipeline";
import type { EffectiveConfig } from "../src/types";

function makeConfig(overrides: Partial<EffectiveConfig["settings"]> = {}): EffectiveConfig {
  return resolveEffectiveConfig(
    { ...DEFAULT_SETTINGS, ...overrides },
    { ...DEFAULT_DEVICE_PROFILE },
    false
  );
}

function createLpDomFixture(): {
  paneEl: HTMLElement;
  contentEl: HTMLElement;
  widgetEl: HTMLElement;
  tableEl: HTMLTableElement;
  cellLineEl: HTMLElement;
  basesWidgetEl: HTMLElement;
  basesTableEl: HTMLTableElement;
} {
  const view = document.createElement("div");
  view.className = "markdown-source-view mod-cm6 is-live-preview is-readable-line-width";
  const paneEl = document.createElement("div");
  paneEl.className = "cm-scroller";
  const contentEl = document.createElement("div");
  contentEl.className = "cm-content";

  const widgetEl = document.createElement("div");
  widgetEl.className = "cm-embed-block markdown-rendered cm-table-widget";
  const wrapper = document.createElement("div");
  wrapper.className = "table-wrapper";
  const tableEl = document.createElement("table");
  tableEl.className = "table-editor";

  const thead = document.createElement("thead");
  const htr = document.createElement("tr");
  ["模块", "说明", "耗时"].forEach((label) => {
    const th = document.createElement("th");
    const cw = document.createElement("div");
    cw.className = "table-cell-wrapper";
    const line = document.createElement("div");
    line.className = "cm-line";
    line.textContent = label;
    cw.appendChild(line);
    th.appendChild(cw);
    htr.appendChild(th);
  });
  thead.appendChild(htr);
  tableEl.appendChild(thead);

  const tbody = document.createElement("tbody");
  let cellLineEl!: HTMLElement;
  [
    ["智能列宽", "CJK 1.85 倍视觉权重与四档分配", "1.2 ms"],
    ["破栏引擎", "4K 整数像素对称扩展与分屏防溢出", "0.4 ms"],
  ].forEach((rowVals, rIdx) => {
    const tr = document.createElement("tr");
    rowVals.forEach((val, cIdx) => {
      const td = document.createElement("td");
      const cw = document.createElement("div");
      cw.className = "table-cell-wrapper";
      const line = document.createElement("div");
      line.className = "cm-line";
      line.tabIndex = 0;
      line.textContent = val;
      if (rIdx === 0 && cIdx === 0) cellLineEl = line;
      cw.appendChild(line);
      td.appendChild(cw);
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  tableEl.appendChild(tbody);
  wrapper.appendChild(tableEl);
  widgetEl.appendChild(wrapper);

  // Add native Obsidian CM6 handles
  const colBtn = document.createElement("div");
  colBtn.className = "table-col-btn";
  widgetEl.appendChild(colBtn);

  // Add hard-excluded .bases-view table
  const basesWidgetEl = document.createElement("div");
  basesWidgetEl.className = "bases-view cm-embed-block cm-table-widget";
  const basesTableEl = document.createElement("table");
  basesTableEl.className = "table-editor";
  basesTableEl.innerHTML = "<thead><tr><th>Base</th></tr></thead><tbody><tr><td>Row</td></tr></tbody>";
  basesWidgetEl.appendChild(basesTableEl);

  contentEl.appendChild(widgetEl);
  contentEl.appendChild(basesWidgetEl);
  paneEl.appendChild(contentEl);
  view.appendChild(paneEl);
  document.body.appendChild(view);

  return {
    paneEl,
    contentEl,
    widgetEl,
    tableEl,
    cellLineEl,
    basesWidgetEl,
    basesTableEl,
  };
}

describe("LivePreviewTablePipeline Safety (Redline R3 / Seam Lock #3 / L-010)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("never injects <colgroup>, never wraps table.table-editor, never mutates .table-cell-wrapper, uses .rmd-lp-table-host, and skips .bases-view", () => {
    const { paneEl, widgetEl, tableEl, basesWidgetEl, basesTableEl } =
      createLpDomFixture();

    const cellSnapshots = Array.from(
      tableEl.querySelectorAll(".table-cell-wrapper")
    ).map((el) => ({
      childCount: el.childNodes.length,
      className: el.className,
      html: el.innerHTML,
    }));

    const breakout = new BreakoutLayoutManager({
      getEdgeGutterPx: () => 28,
      getMaxBreakoutWidthPx: () => 1440,
    });
    const lp = new LivePreviewTablePipeline(breakout, () => makeConfig());
    lp.attachPane(paneEl);

    // Zero <colgroup> and zero extra wrapper around table.table-editor
    expect(tableEl.querySelector(":scope > colgroup")).toBeNull();
    expect(tableEl.parentElement?.classList.contains("table-wrapper")).toBe(true);
    expect(widgetEl.classList.contains("rmd-lp-table-host")).toBe(true);
    expect(widgetEl.classList.contains("rmd-table-host")).toBe(false);
    expect(widgetEl.classList.contains("rmd-scroll-2d")).toBe(false);

    // First-row cells receive inline width/minWidth; numeric column detected
    const firstRowCells = Array.from(tableEl.rows[0].cells);
    expect(firstRowCells[0].style.width).not.toBe("");
    expect(firstRowCells[0].style.minWidth).not.toBe("");
    expect(firstRowCells[2].classList.contains("rmd-col-numeric")).toBe(true);

    // Zero mutations inside .table-cell-wrapper
    const afterSnapshots = Array.from(
      tableEl.querySelectorAll(".table-cell-wrapper")
    ).map((el) => ({
      childCount: el.childNodes.length,
      className: el.className,
      html: el.innerHTML,
    }));
    expect(afterSnapshots).toEqual(cellSnapshots);

    // .bases-view hard-excluded
    expect(basesWidgetEl.classList.contains("rmd-lp-table-host")).toBe(false);
    expect(basesTableEl.rows[0].cells[0].style.width).toBe("");

    lp.destroy();
    breakout.destroy();
  });

  it("freezes style recalculation while :focus-within is active and refreshes on focusout rAF", async () => {
    const { paneEl, widgetEl, tableEl, cellLineEl } = createLpDomFixture();
    const breakout = new BreakoutLayoutManager({
      getEdgeGutterPx: () => 28,
      getMaxBreakoutWidthPx: () => 1440,
    });
    const lp = new LivePreviewTablePipeline(breakout, () => makeConfig());
    lp.attachPane(paneEl);

    const col0Cell = tableEl.rows[0].cells[0] as HTMLElement;
    const initialMinWidth = col0Cell.style.minWidth;

    // Verify focusin snapshots pixel widths & adds .rmd-lp-editing when rects > 0 (BD-P1-01)
    vi.spyOn(tableEl, "getBoundingClientRect").mockReturnValue({
      width: 600, height: 120, top: 0, left: 0, right: 600, bottom: 120, x: 0, y: 0, toJSON: () => ({}),
    } as DOMRect);
    const mockCellWidths = [120, 360, 120];
    Array.from(tableEl.rows[0].cells).forEach((cell, idx) => {
      vi.spyOn(cell, "getBoundingClientRect").mockReturnValue({
        width: mockCellWidths[idx], height: 40, top: 0, left: 0, right: mockCellWidths[idx], bottom: 40, x: 0, y: 0, toJSON: () => ({}),
      } as DOMRect);
    });

    // Focus inside cell 0 (jsdom matches :focus-within for focused child)
    cellLineEl.focus();
    cellLineEl.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expect(widgetEl.matches(":focus-within")).toBe(true);
    expect(widgetEl.classList.contains("rmd-lp-editing")).toBe(true);
    expect(tableEl.style.width).toBe("600px");
    expect(col0Cell.style.width).toBe("120px");

    // Mutate text significantly while focused and force refresh
    cellLineEl.textContent =
      "这是编辑状态下持续输入的长文本内容用于验证聚焦冻结机制绝不引发列宽抖动或光标跳变";
    lp.refreshAll();
    expect(col0Cell.style.minWidth).toBe(initialMinWidth);
    expect(col0Cell.style.width).toBe("120px");

    // Blur out of the widget -> schedules single-rAF refresh
    const rafQueue: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });
    cellLineEl.blur();
    cellLineEl.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    expect(col0Cell.style.minWidth).toBe(initialMinWidth);
    expect(rafQueue.length).toBe(1);

    // Flush rAF -> removes .rmd-lp-editing, clears table.style.width, recalculates col 0
    rafQueue[0](16);
    expect(widgetEl.classList.contains("rmd-lp-editing")).toBe(false);
    expect(tableEl.style.width).toBe("");
    expect(col0Cell.style.minWidth).not.toBe(initialMinWidth);

    lp.destroy();
    breakout.destroy();
  });

  it("does not enter a MutationObserver feedback loop on widget style updates", async () => {
    const { paneEl, contentEl, tableEl } = createLpDomFixture();
    const originalMO = globalThis.MutationObserver;
    let observerCallbackCount = 0;

    class CountingMO extends originalMO {
      constructor(cb: MutationCallback) {
        super((mutations, obs) => {
          observerCallbackCount += 1;
          cb(mutations, obs);
        });
      }
    }
    globalThis.MutationObserver = CountingMO as typeof MutationObserver;

    try {
      const breakout = new BreakoutLayoutManager({
        getEdgeGutterPx: () => 28,
        getMaxBreakoutWidthPx: () => 1440,
      });
      const lp = new LivePreviewTablePipeline(breakout, () => makeConfig());
      lp.attachPane(paneEl);

      // Flush microtasks after attach — our inline style writes must NOT trigger childList mutations
      await Promise.resolve();
      await Promise.resolve();
      expect(observerCallbackCount).toBe(0);

      // Dynamically insert a fresh CM6 table widget -> single pass, zero runaway loop
      const extra = document.createElement("div");
      extra.className = "cm-embed-block markdown-rendered cm-table-widget";
      extra.innerHTML =
        '<div class="table-wrapper"><table class="table-editor"><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table></div>';
      contentEl.appendChild(extra);
      await Promise.resolve();
      await Promise.resolve();

      expect(extra.classList.contains("rmd-lp-table-host")).toBe(true);
      expect(tableEl.querySelector(":scope > colgroup")).toBeNull();
      expect(observerCallbackCount).toBeLessThanOrEqual(2);

      lp.destroy();
      breakout.destroy();
    } finally {
      globalThis.MutationObserver = originalMO;
    }
  });

  it("cleans up .rmd-lp-table-host and inline styles deterministically on detachPane()", () => {
    const { paneEl, widgetEl, tableEl } = createLpDomFixture();
    const breakout = new BreakoutLayoutManager({
      getEdgeGutterPx: () => 28,
      getMaxBreakoutWidthPx: () => 1440,
    });
    const lp = new LivePreviewTablePipeline(breakout, () => makeConfig());
    lp.attachPane(paneEl);
    expect(widgetEl.classList.contains("rmd-lp-table-host")).toBe(true);

    lp.detachPane(paneEl);
    expect(widgetEl.classList.contains("rmd-lp-table-host")).toBe(false);
    expect((tableEl.rows[0].cells[0] as HTMLElement).style.width).toBe("");
    expect((tableEl.rows[0].cells[0] as HTMLElement).style.minWidth).toBe("");
    breakout.destroy();
  });
});
