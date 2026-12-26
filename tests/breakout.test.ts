import { describe, expect, it } from "vitest";
import {
  computeBreakoutDecision,
  resolveFreezeViewportDecision,
} from "../src/table/breakout-math";
import type { BreakoutContextInput, PaneGeometry } from "../src/types";

function makeGeom(overrides: Partial<PaneGeometry> = {}): PaneGeometry {
  return {
    paneLeft: 0,
    paneRight: 1440,
    proseLeft: 370,
    proseRight: 1070, // proseWidth = 700
    gutterRight: null,
    edgeGutterPx: 28,
    maxBreakoutWidthPx: 1440,
    noteOverride: "none",
    ...overrides,
  };
}

function makeCtx(
  overrides: Partial<BreakoutContextInput> = {}
): BreakoutContextInput {
  return {
    desiredWidthPx: 1000,
    tableMinWidthPx: 850,
    bodyRowCount: 10,
    hasSpan: false,
    firstColMinPx: 120,
    pipelineMode: "reading",
    isNested: false,
    breakoutEnabled: true,
    stickyHeaderMode: "smart",
    tallMatrixRowThreshold: 18,
    stickyFirstColumnOnOverflow: true,
    ...overrides,
  };
}

describe("computeBreakoutDecision — 3-Zone 4K Integer Symmetry (D-007 / L-007)", () => {
  it("keeps narrow tables inside prose width with marginLeftPx === 0 (never -0)", () => {
    const decision = computeBreakoutDecision(
      makeGeom(),
      makeCtx({ desiredWidthPx: 620, tableMinWidthPx: 480 })
    );
    expect(decision.shouldBreakout).toBe(false);
    expect(decision.deltaPx).toBe(0);
    expect(decision.targetWidthPx).toBe(700);
    expect(Object.is(decision.marginLeftPx, 0)).toBe(true);
    expect(decision.isOverflowingX).toBe(false);
    expect(decision.scrollBranch).toBe("none");
  });

  it("expands medium-wide tables symmetrically to exact desired width", () => {
    const decision = computeBreakoutDecision(
      makeGeom(),
      makeCtx({ desiredWidthPx: 1000, tableMinWidthPx: 880 })
    );
    expect(decision.shouldBreakout).toBe(true);
    expect(decision.deltaPx).toBe(150);
    expect(decision.targetWidthPx).toBe(1000);
    expect(decision.marginLeftPx).toBe(-150);
    expect(decision.isOverflowingX).toBe(false);
    expect(decision.scrollBranch).toBe("none");
  });

  it("clamps ultra-wide tables to available width and marks overflow", () => {
    const decision = computeBreakoutDecision(
      makeGeom(),
      makeCtx({ desiredWidthPx: 1800, tableMinWidthPx: 1500 })
    );
    // left/right free = 370 - 28 = 342; maxCapHalf = (1440 - 700)/2 = 370 -> deltaMax = 342
    expect(decision.deltaPx).toBe(342);
    expect(decision.targetWidthPx).toBe(1384);
    expect(decision.marginLeftPx).toBe(-342);
    expect(decision.availableWidthPx).toBe(1384);
    expect(decision.isOverflowingX).toBe(true);
    expect(decision.scrollBranch).toBe("scroll-x"); // 10 rows < 18
  });

  it("enforces exact integer deltaPx under fractional 4K DPR geometry (zero .5px blur)", () => {
    const decision = computeBreakoutDecision(
      makeGeom({
        paneLeft: 0.3,
        paneRight: 1706.7,
        proseLeft: 503.4,
        proseRight: 1203.9, // proseWidth = 700.5
        maxBreakoutWidthPx: 2400,
      }),
      makeCtx({ desiredWidthPx: 1650.4, tableMinWidthPx: 1200 })
    );
    expect(Number.isInteger(decision.deltaPx)).toBe(true);
    expect(Number.isInteger(decision.marginLeftPx)).toBe(true);
    expect(Number.isInteger(decision.targetWidthPx)).toBe(true);
    expect(decision.marginLeftPx).toBe(-decision.deltaPx);
  });

  it("respects CM6 .cm-gutters R_gutters + 16px symmetry clearance", () => {
    const decision = computeBreakoutDecision(
      makeGeom({
        paneLeft: 0,
        paneRight: 960,
        proseLeft: 130,
        proseRight: 830, // proseWidth = 700
        gutterRight: 56, // leftBound = max(28, 56+16) = 72 -> deltaLeft = 58
      }),
      makeCtx({
        pipelineMode: "live-preview",
        desiredWidthPx: 1000,
        tableMinWidthPx: 900,
      })
    );
    // rightBound = 932 -> deltaRight = 102; min(58, 102) = 58
    expect(decision.deltaPx).toBe(58);
    expect(decision.targetWidthPx).toBe(816);
    expect(decision.marginLeftPx).toBe(-58);
    expect(decision.isOverflowingX).toBe(true);
    expect(decision.scrollBranch).toBe("scroll-x"); // Live Preview NEVER scroll-2d
  });

  it("supports maxBreakoutWidthPx === 0 (uncapped) beating default 1440px on 4K canvas", () => {
    const capped = computeBreakoutDecision(
      makeGeom({ paneRight: 2560, proseLeft: 930, proseRight: 1630, maxBreakoutWidthPx: 1440 }),
      makeCtx({ desiredWidthPx: 2200, tableMinWidthPx: 1800 })
    );
    const uncapped = computeBreakoutDecision(
      makeGeom({ paneRight: 2560, proseLeft: 930, proseRight: 1630, maxBreakoutWidthPx: 0 }),
      makeCtx({ desiredWidthPx: 2200, tableMinWidthPx: 1800 })
    );
    expect(capped.targetWidthPx).toBe(1440);
    expect(capped.isOverflowingX).toBe(true);
    expect(uncapped.targetWidthPx).toBe(2200);
    expect(uncapped.isOverflowingX).toBe(false);
  });

  it("disables breakout when Readable Line Length is OFF, nested, or rmd-no-breakout, and honors rmd-table-full", () => {
    const rllOff = computeBreakoutDecision(
      makeGeom({ paneLeft: 0, paneRight: 1440, proseLeft: 28, proseRight: 1412 }),
      makeCtx({ desiredWidthPx: 1800, tableMinWidthPx: 1500 })
    );
    expect(rllOff.deltaPx).toBe(0);
    expect(Object.is(rllOff.marginLeftPx, 0)).toBe(true);

    const nested = computeBreakoutDecision(
      makeGeom(),
      makeCtx({ isNested: true, desiredWidthPx: 1200 })
    );
    expect(nested.shouldBreakout).toBe(false);
    expect(nested.deltaPx).toBe(0);

    const noBreakout = computeBreakoutDecision(
      makeGeom({ noteOverride: "no-breakout" }),
      makeCtx({ desiredWidthPx: 1200 })
    );
    expect(noBreakout.shouldBreakout).toBe(false);

    const full = computeBreakoutDecision(
      makeGeom({ noteOverride: "table-full" }),
      makeCtx({ desiredWidthPx: 650, tableMinWidthPx: 500 })
    );
    expect(full.deltaPx).toBe(342);
    expect(full.targetWidthPx).toBe(1384);
  });
});

describe("resolveFreezeViewportDecision — Seam Lock #3 Truth Table", () => {
  it("evaluates all 3 stickyHeaderMode branches across fit, short-overflow, and tall-overflow", () => {
    // mode = "off"
    expect(
      resolveFreezeViewportDecision(false, makeCtx({ stickyHeaderMode: "off" }))
    ).toEqual({
      scrollBranch: "none",
      stickyHeader: false,
      stickyFirstCol: false,
      stickyFirstColWidthPx: 0,
    });
    expect(
      resolveFreezeViewportDecision(
        true,
        makeCtx({ stickyHeaderMode: "off", bodyRowCount: 30 })
      )
    ).toEqual({
      scrollBranch: "scroll-x",
      stickyHeader: false,
      stickyFirstCol: false,
      stickyFirstColWidthPx: 0,
    });

    // mode = "smart"
    expect(
      resolveFreezeViewportDecision(false, makeCtx({ stickyHeaderMode: "smart" }))
    ).toEqual({
      scrollBranch: "none",
      stickyHeader: true,
      stickyFirstCol: false,
      stickyFirstColWidthPx: 0,
    });
    expect(
      resolveFreezeViewportDecision(
        true,
        makeCtx({ stickyHeaderMode: "smart", bodyRowCount: 17 })
      )
    ).toEqual({
      scrollBranch: "scroll-x",
      stickyHeader: false,
      stickyFirstCol: false,
      stickyFirstColWidthPx: 0,
    });
    expect(
      resolveFreezeViewportDecision(
        true,
        makeCtx({ stickyHeaderMode: "smart", bodyRowCount: 18, firstColMinPx: 140 })
      )
    ).toEqual({
      scrollBranch: "scroll-2d",
      stickyHeader: true,
      stickyFirstCol: true,
      stickyFirstColWidthPx: 140,
    });

    // mode = "always"
    expect(
      resolveFreezeViewportDecision(
        true,
        makeCtx({ stickyHeaderMode: "always", bodyRowCount: 4, firstColMinPx: 110 })
      )
    ).toEqual({
      scrollBranch: "scroll-2d",
      stickyHeader: true,
      stickyFirstCol: true,
      stickyFirstColWidthPx: 110,
    });
  });

  it("blocks sticky first col on spanned tables or col0 > 220px and blocks scroll-2d in Live Preview / nested", () => {
    expect(
      resolveFreezeViewportDecision(
        true,
        makeCtx({ bodyRowCount: 30, hasSpan: true })
      ).stickyFirstCol
    ).toBe(false);

    expect(
      resolveFreezeViewportDecision(
        true,
        makeCtx({ bodyRowCount: 30, firstColMinPx: 221 })
      ).stickyFirstCol
    ).toBe(false);

    expect(
      resolveFreezeViewportDecision(
        true,
        makeCtx({ pipelineMode: "live-preview", stickyHeaderMode: "always", bodyRowCount: 40 })
      )
    ).toEqual({
      scrollBranch: "scroll-x",
      stickyHeader: false,
      stickyFirstCol: false,
      stickyFirstColWidthPx: 0,
    });

    expect(
      resolveFreezeViewportDecision(
        true,
        makeCtx({ isNested: true, stickyHeaderMode: "always", bodyRowCount: 40 })
      )
    ).toEqual({
      scrollBranch: "scroll-x",
      stickyHeader: false,
      stickyFirstCol: false,
      stickyFirstColWidthPx: 0,
    });
  });
});
