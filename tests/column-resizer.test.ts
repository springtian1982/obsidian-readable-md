import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  COL_RESIZE_HIT_PX,
  COL_RESIZE_SORT_SUPPRESS_MS,
  DEFAULT_SETTINGS,
  LP_RESIZER_TOP_CLEARANCE_PX,
  MANUAL_COL_MIN_PX,
} from "../src/constants";
import { mergeSettings } from "../src/storage/settings-schema";
import {
  applyManualWidthsToTable,
  attachLivePreviewColumnResizers,
  attachReadingColumnResizers,
  computeAdjacentColumnResize,
  computeLpSeamPositions,
  getManualLockedTableWidth,
  getManualResizeState,
  isWithinSortSuppressWindow,
  resetManualColumnResize,
  syncLivePreviewSeamHandles,
  syncStickySeamAnchor,
  wasTableRecentlyResized,
} from "../src/table/column-resizer";
import { extractCellVisibleText } from "../src/table/sizer";

function mockRect(el: Element, rect: Partial<DOMRect>): void {
  const full: DOMRect = {
    x: rect.left ?? 0,
    y: rect.top ?? 0,
    left: rect.left ?? 0,
    top: rect.top ?? 0,
    right: (rect.left ?? 0) + (rect.width ?? 0),
    bottom: (rect.top ?? 0) + (rect.height ?? 0),
    width: rect.width ?? 0,
    height: rect.height ?? 0,
    toJSON: () => ({}),
  };
  Object.defineProperty(el, "getBoundingClientRect", {
    configurable: true,
    value: () => full,
  });
}

function makeReadingTable(colWidths: number[]): {
  table: HTMLTableElement;
  cols: HTMLTableColElement[];
  ths: HTMLTableCellElement[];
} {
  const wrap = document.createElement("div");
  const colTags = colWidths.map(() => `<col style="min-width: 180px;">`).join("");
  const thTags = colWidths.map((_, i) => `<th>列${i}</th>`).join("");
  const tdTags = colWidths.map((_, i) => `<td>值${i}</td>`).join("");
  wrap.innerHTML = `<table><colgroup>${colTags}</colgroup><thead><tr>${thTags}</tr></thead><tbody><tr>${tdTags}</tr></tbody></table>`;
  const table = wrap.querySelector("table") as HTMLTableElement;
  const cols = Array.from(table.querySelectorAll("col")) as HTMLTableColElement[];
  const ths = Array.from(table.querySelectorAll("th")) as HTMLTableCellElement[];
  let cursorX = 0;
  for (let i = 0; i < colWidths.length; i++) {
    mockRect(ths[i], { left: cursorX, top: 20, width: colWidths[i], height: 36 });
    cursorX += colWidths[i];
  }
  mockRect(table, { left: 0, top: 20, width: cursorX + 2, height: 100 }); // +2px border box test
  document.body.appendChild(wrap);
  return { table, cols, ths };
}

function makeLpWidget(colWidths: number[]): {
  widget: HTMLDivElement;
  wrapper: HTMLDivElement;
  table: HTMLTableElement;
  ths: HTMLTableCellElement[];
} {
  const widget = document.createElement("div");
  widget.className = "cm-embed-block cm-table-widget rmd-lp-table-host";
  const wrapper = document.createElement("div");
  wrapper.className = "table-wrapper";
  const table = document.createElement("table");
  table.className = "table-editor";
  const thead = document.createElement("thead");
  const tr = document.createElement("tr");
  const ths: HTMLTableCellElement[] = [];
  let cursorX = 100;
  for (let i = 0; i < colWidths.length; i++) {
    const th = document.createElement("th");
    th.textContent = `头${i}`;
    mockRect(th, { left: cursorX, top: 50, width: colWidths[i], height: 40 });
    cursorX += colWidths[i];
    tr.appendChild(th);
    ths.push(th);
  }
  thead.appendChild(tr);
  table.appendChild(thead);
  wrapper.appendChild(table);
  widget.appendChild(wrapper);
  mockRect(widget, { left: 100, top: 50, width: cursorX - 100, height: 140 });
  mockRect(wrapper, { left: 100, top: 50, width: cursorX - 100, height: 140 });
  mockRect(table, { left: 100, top: 50, width: cursorX - 100, height: 140 });
  document.body.appendChild(widget);
  return { widget, wrapper, table, ths };
}

describe("T7 Column Resizer — Pure Zero-Coupling Math & Schema", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-27T12:00:00Z"));
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.useRealTimers();
  });

  it("conserves adjacent-pair sum & keeps non-adjacent columns bit-identical across chained drags", () => {
    const init = [120, 180, 240, 150, 210];
    const outer = 902;

    const r1 = computeAdjacentColumnResize(
      { colWidthsPx: init, tableOuterWidthPx: outer },
      1,
      55.33
    );
    expect(r1).not.toBeNull();
    if (!r1) return;
    expect(Math.abs(r1.leftWidthPx + r1.rightWidthPx - (init[1] + init[2]))).toBeLessThan(1e-6);
    expect(r1.nextWidthsPx[0]).toBe(init[0]);
    expect(r1.nextWidthsPx[3]).toBe(init[3]);
    expect(r1.nextWidthsPx[4]).toBe(init[4]);
    expect(r1.tableOuterWidthPx).toBe(outer);

    // Chained drag on seam 3 uses r1 output; cols 0, 1, 2 must remain unchanged.
    const r2 = computeAdjacentColumnResize(
      { colWidthsPx: r1.nextWidthsPx, tableOuterWidthPx: outer },
      3,
      -42.75
    );
    expect(r2).not.toBeNull();
    if (!r2) return;
    expect(Math.abs(r2.leftWidthPx + r2.rightWidthPx - (init[3] + init[4]))).toBeLessThan(1e-6);
    expect(r2.nextWidthsPx[0]).toBe(init[0]);
    expect(r2.nextWidthsPx[1]).toBe(r1.nextWidthsPx[1]);
    expect(r2.nextWidthsPx[2]).toBe(r1.nextWidthsPx[2]);

    // Fractional high-precision input still conserves pair sum to < 1e-6.
    const r3 = computeAdjacentColumnResize(
      { colWidthsPx: [133.333, 211.777, 100.5], tableOuterWidthPx: 445.61 },
      0,
      19.123
    );
    expect(r3).not.toBeNull();
    if (!r3) return;
    expect(Math.abs(r3.leftWidthPx + r3.rightWidthPx - (133.333 + 211.777))).toBeLessThan(1e-6);
    expect(r3.nextWidthsPx[2]).toBe(100.5);
  });

  it("enforces zero-jump floor on narrow (< 48px) columns and clamps both directions cleanly", () => {
    const narrow = computeAdjacentColumnResize(
      { colWidthsPx: [36, 160, 120], tableOuterWidthPx: 316 },
      0,
      0
    );
    expect(narrow?.clampedDx).toBe(0);
    expect(narrow?.leftWidthPx).toBe(36);
    expect(narrow?.rightWidthPx).toBe(160);
    expect(narrow?.nextWidthsPx[2]).toBe(120);

    // Dragging left on an already-narrow 36px col cannot shrink below 36px.
    const shrinkNarrow = computeAdjacentColumnResize(
      { colWidthsPx: [36, 160, 120], tableOuterWidthPx: 316 },
      0,
      -50
    );
    expect(shrinkNarrow?.clampedDx).toBe(0);
    expect(shrinkNarrow?.leftWidthPx).toBe(36);
    expect(shrinkNarrow?.rightWidthPx).toBe(160);

    // Standard >= 48px pair clamps strictly at MANUAL_COL_MIN_PX = 48.
    const clampLeft = computeAdjacentColumnResize(
      { colWidthsPx: [100, 120], tableOuterWidthPx: 220 },
      0,
      -200
    );
    expect(clampLeft?.leftWidthPx).toBe(MANUAL_COL_MIN_PX);
    expect(clampLeft?.rightWidthPx).toBe(172);
    expect(clampLeft?.clampedDx).toBe(-52);

    const clampRight = computeAdjacentColumnResize(
      { colWidthsPx: [100, 120], tableOuterWidthPx: 220 },
      0,
      200
    );
    expect(clampRight?.leftWidthPx).toBe(172);
    expect(clampRight?.rightWidthPx).toBe(MANUAL_COL_MIN_PX);
    expect(clampRight?.clampedDx).toBe(72);

    // Invalid inputs return null.
    expect(computeAdjacentColumnResize({ colWidthsPx: [100], tableOuterWidthPx: 100 }, 0, 10)).toBeNull();
    expect(computeAdjacentColumnResize({ colWidthsPx: [100, 100], tableOuterWidthPx: 200 }, 1, 10)).toBeNull();
    expect(computeAdjacentColumnResize({ colWidthsPx: [100, 100], tableOuterWidthPx: 200 }, 0, NaN)).toBeNull();
  });

  it("evaluates 250ms T6 sort suppression window accurately", () => {
    expect(isWithinSortSuppressWindow(undefined, 1000, false)).toBe(false);
    expect(isWithinSortSuppressWindow(undefined, 1000, true)).toBe(true);
    expect(isWithinSortSuppressWindow(1000, 1249, false)).toBe(true);
    expect(isWithinSortSuppressWindow(1000, 1000 + COL_RESIZE_SORT_SUPPRESS_MS, false)).toBe(false);
    expect(isWithinSortSuppressWindow(1000, 999, false)).toBe(false);
  });

  it("computes CM6 Live Preview external seam positions with 8px top clearance and scroll clipping", () => {
    const positions = computeLpSeamPositions(
      { left: 100, top: 50 },
      { left: 120, right: 420 },
      [
        { right: 122, top: 50, height: 36 }, // clipped (122 < 124)
        { right: 260, top: 50, height: 36 }, // visible
        { right: 418, top: 50, height: 36 }, // clipped (418 > 416)
        { right: 520, top: 50, height: 36 }, // final cell edge ignored
      ]
    );
    expect(positions).toHaveLength(3);
    expect(positions[0].visible).toBe(false);
    expect(positions[1]).toEqual({
      seamIndex: 1,
      leftPx: Math.round(260 - 100 - COL_RESIZE_HIT_PX / 2),
      topPx: LP_RESIZER_TOP_CLEARANCE_PX,
      heightPx: 36 - LP_RESIZER_TOP_CLEARANCE_PX,
      visible: true,
    });
    expect(positions[2].visible).toBe(false);
  });

  it("sanitizes enableManualColumnResize schema key with default true", () => {
    expect(DEFAULT_SETTINGS.enableManualColumnResize).toBe(true);
    expect(mergeSettings(undefined).enableManualColumnResize).toBe(true);
    expect(mergeSettings({}).enableManualColumnResize).toBe(true);
    expect(mergeSettings({ enableManualColumnResize: false }).enableManualColumnResize).toBe(false);
    expect(mergeSettings({ enableManualColumnResize: "yes" }).enableManualColumnResize).toBe(true);
  });
});

describe("T7 Column Resizer — DOM Controllers, Sticky Seam 0, Reset & LP Redline R3", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-27T12:00:00Z"));
  });

  afterEach(() => {
    document.body.innerHTML = "";
    document.body.className = "";
    vi.useRealTimers();
  });

  it("mounts Reading View handles excluded from visible text, locks outer width, drags with zero coupling, suppresses T6 sort, and resets on dblclick", () => {
    const { table, cols, ths } = makeReadingTable([100, 150, 200, 120]);
    const onStickyCol0Resize = vi.fn();
    const onDragEnd = vi.fn();
    const onReset = vi.fn();

    const dispose = attachReadingColumnResizers(table, {
      onStickyCol0Resize,
      onDragEnd,
      onReset,
    });

    // Seam i mounts on th[i+1] when col 0 is not sticky.
    expect(ths[0].querySelector(".rmd-col-resizer")).toBeNull();
    expect(ths[1].querySelector('[data-rmd-seam="0"]')).not.toBeNull();
    expect(ths[2].querySelector('[data-rmd-seam="1"]')).not.toBeNull();
    expect(ths[3].querySelector('[data-rmd-seam="2"]')).not.toBeNull();
    expect(extractCellVisibleText(ths[1])).toBe("列1");

    // Drag seam 1 (+40px): cols 1 & 2 shift, cols 0 & 3 stay unchanged, outer width stays 572px.
    const seam1 = ths[2].querySelector('[data-rmd-seam="1"]') as HTMLElement;
    seam1.dispatchEvent(new MouseEvent("mousedown", { button: 0, clientX: 250, bubbles: true, cancelable: true }));
    expect(document.body.classList.contains("rmd-is-col-resizing")).toBe(true);
    expect(wasTableRecentlyResized(table)).toBe(true);
    expect(table.classList.contains("rmd-manual-resized")).toBe(true);
    expect(table.style.width).toBe("572px");
    expect(table.style.minWidth).toBe("572px");
    expect(getManualLockedTableWidth(table)).toBe(572);

    window.dispatchEvent(new MouseEvent("mousemove", { clientX: 290 }));
    expect(cols[0].style.width).toBe("100px");
    expect(cols[1].style.width).toBe("190px");
    expect(cols[2].style.width).toBe("160px");
    expect(cols[3].style.width).toBe("120px");
    expect(ths[0].style.minWidth).toBe("0px");
    expect(ths[1].style.width).toBe("190px");
    expect(ths[2].style.width).toBe("160px");
    expect(onStickyCol0Resize).not.toHaveBeenCalled();

    // Release on window.mouseup cleans body lock & triggers 250ms sort suppression window.
    window.dispatchEvent(new MouseEvent("mouseup"));
    expect(document.body.classList.contains("rmd-is-col-resizing")).toBe(false);
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    expect(wasTableRecentlyResized(table)).toBe(true);
    vi.advanceTimersByTime(249);
    expect(wasTableRecentlyResized(table)).toBe(true);
    vi.advanceTimersByTime(1);
    expect(wasTableRecentlyResized(table)).toBe(false);

    // Double-click resets manual state and invokes onReset.
    seam1.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true }));
    expect(table.classList.contains("rmd-manual-resized")).toBe(false);
    expect(getManualLockedTableWidth(table)).toBeNull();
    expect(getManualResizeState(table)).toBeUndefined();
    expect(table.style.width).toBe("");
    expect(cols[1].style.width).toBe("");
    expect(onReset).toHaveBeenCalledTimes(1);

    dispose();
    expect(table.querySelectorAll(".rmd-col-resizer")).toHaveLength(0);
  });

  it("swaps seam 0 anchor between th[1] and th[0].rmd-col-resizer--right and emits live sticky col 0 width", () => {
    const { table, ths } = makeReadingTable([140, 180, 180]);
    const onStickyCol0Resize = vi.fn();
    const dispose = attachReadingColumnResizers(table, { onStickyCol0Resize });

    const seam0 = ths[1].querySelector('[data-rmd-seam="0"]') as HTMLElement;
    expect(seam0.classList.contains("rmd-col-resizer--right")).toBe(false);

    syncStickySeamAnchor(table, true);
    expect(seam0.parentElement).toBe(ths[0]);
    expect(seam0.classList.contains("rmd-col-resizer--right")).toBe(true);

    seam0.dispatchEvent(new MouseEvent("mousedown", { button: 0, clientX: 140, bubbles: true, cancelable: true }));
    window.dispatchEvent(new MouseEvent("mousemove", { clientX: 175 }));
    expect(onStickyCol0Resize).toHaveBeenCalledWith(175);
    window.dispatchEvent(new Event("blur"));
    expect(document.body.classList.contains("rmd-is-col-resizing")).toBe(false);

    syncStickySeamAnchor(table, false);
    expect(seam0.parentElement).toBe(ths[1]);
    expect(seam0.classList.contains("rmd-col-resizer--right")).toBe(false);

    dispose();
  });

  it("keeps CM6 Live Preview overlay lazy (0 idle nodes, 0 nodes inside table.table-editor) and guards editing mode", () => {
    const { widget, table, ths } = makeLpWidget([120, 160, 200]);
    const onBefore = vi.fn();
    const onAfter = vi.fn();
    const onReset = vi.fn();

    const dispose = attachLivePreviewColumnResizers(widget, table, {
      onBeforeOverlayMutate: onBefore,
      onAfterOverlayMutate: onAfter,
      onReset,
    });

    // Attach MUST create 0 DOM nodes (preserves observerCallbackCount === 0).
    expect(widget.querySelector(".rmd-lp-resizer-layer")).toBeNull();
    expect(table.querySelectorAll(".rmd-col-resizer")).toHaveLength(0);
    expect(onBefore).not.toHaveBeenCalled();

    // While .rmd-lp-editing is set, hover does not mount overlay.
    widget.classList.add("rmd-lp-editing");
    widget.dispatchEvent(new MouseEvent("mouseenter"));
    expect(widget.querySelector(".rmd-lp-resizer-layer")).toBeNull();
    widget.classList.remove("rmd-lp-editing");

    // Hover outside editing mode mounts external overlay directly under widget.
    widget.dispatchEvent(new MouseEvent("mouseenter"));
    const layer = widget.querySelector(".rmd-lp-resizer-layer") as HTMLElement;
    expect(layer).not.toBeNull();
    expect(layer.parentElement).toBe(widget);
    expect(table.contains(layer)).toBe(false);
    expect(table.querySelectorAll(".rmd-col-resizer")).toHaveLength(0);
    expect(table.querySelectorAll("colgroup")).toHaveLength(0);
    expect(layer.children).toHaveLength(2);
    expect(onBefore.mock.calls.length).toBeGreaterThan(0);
    expect(onAfter.mock.calls.length).toBe(onBefore.mock.calls.length);

    // Drag seam 0 (+30px): updates ONLY firstRow.cells[0..1] and moves ONLY seam 0 handle.
    const h0 = layer.children[0] as HTMLElement;
    const h1 = layer.children[1] as HTMLElement;
    const h0Start = parseFloat(h0.style.left);
    const h1Start = parseFloat(h1.style.left);
    h0.dispatchEvent(new MouseEvent("mousedown", { button: 0, clientX: 220, bubbles: true, cancelable: true }));
    window.dispatchEvent(new MouseEvent("mousemove", { clientX: 250 }));
    expect(ths[0].style.width).toBe("150px");
    expect(ths[1].style.width).toBe("130px");
    expect(ths[2].style.width).toBe("200px");
    expect(table.querySelectorAll("colgroup")).toHaveLength(0);
    expect(parseFloat(h0.style.left)).toBe(h0Start + 30);
    expect(parseFloat(h1.style.left)).toBe(h1Start);

    // Dispose aborts active drag and removes external layer cleanly.
    dispose();
    expect(document.body.classList.contains("rmd-is-col-resizing")).toBe(false);
    expect(widget.querySelector(".rmd-lp-resizer-layer")).toBeNull();

    // Standalone apply/sync/reset check in live-preview mode.
    applyManualWidthsToTable(table, { colCount: 3, colWidthsPx: [150, 130, 200], tableOuterWidthPx: 480 }, "live-preview");
    expect(table.classList.contains("rmd-manual-resized")).toBe(true);
    syncLivePreviewSeamHandles(widget, table); // safe no-op without layer
    resetManualColumnResize(table, "live-preview");
    expect(table.classList.contains("rmd-manual-resized")).toBe(false);
    expect(ths[0].style.width).toBe("");
  });
});
