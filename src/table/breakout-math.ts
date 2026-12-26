import { STICKY_FIRST_COL_MAX_PX } from "../constants";
import type {
  BreakoutContextInput,
  BreakoutDecision,
  FreezeViewportDecision,
  PaneGeometry,
} from "../types";

const CM_GUTTER_CLEARANCE_PX = 16;

/**
 * Deterministic Seam Lock #3 truth table for sticky headers and 2D overflow scrolling.
 * Live Preview and nested containers NEVER return "scroll-2d" (no 75vh clamp).
 */
export function resolveFreezeViewportDecision(
  isOverflowingX: boolean,
  ctx: BreakoutContextInput
): FreezeViewportDecision {
  if (ctx.pipelineMode === "live-preview" || ctx.isNested) {
    return {
      scrollBranch: isOverflowingX ? "scroll-x" : "none",
      stickyHeader: false,
      stickyFirstCol: false,
      stickyFirstColWidthPx: 0,
    };
  }

  const stickyFirstEligible =
    ctx.stickyFirstColumnOnOverflow &&
    !ctx.hasSpan &&
    ctx.firstColMinPx > 0 &&
    ctx.firstColMinPx <= STICKY_FIRST_COL_MAX_PX;

  if (ctx.stickyHeaderMode === "off") {
    return {
      scrollBranch: isOverflowingX ? "scroll-x" : "none",
      stickyHeader: false,
      stickyFirstCol: false,
      stickyFirstColWidthPx: 0,
    };
  }

  if (ctx.stickyHeaderMode === "always") {
    if (!isOverflowingX) {
      return {
        scrollBranch: "none",
        stickyHeader: true,
        stickyFirstCol: false,
        stickyFirstColWidthPx: 0,
      };
    }
    return {
      scrollBranch: "scroll-2d",
      stickyHeader: true,
      stickyFirstCol: stickyFirstEligible,
      stickyFirstColWidthPx: stickyFirstEligible ? ctx.firstColMinPx : 0,
    };
  }

  // "smart" mode
  if (!isOverflowingX) {
    return {
      scrollBranch: "none",
      stickyHeader: true,
      stickyFirstCol: false,
      stickyFirstColWidthPx: 0,
    };
  }

  if (ctx.bodyRowCount < ctx.tallMatrixRowThreshold) {
    return {
      scrollBranch: "scroll-x",
      stickyHeader: false,
      stickyFirstCol: false,
      stickyFirstColWidthPx: 0,
    };
  }

  return {
    scrollBranch: "scroll-2d",
    stickyHeader: true,
    stickyFirstCol: stickyFirstEligible,
    stickyFirstColWidthPx: stickyFirstEligible ? ctx.firstColMinPx : 0,
  };
}

/**
 * Computes 4K integer-pixel symmetrical breakout geometry (D-007 / L-007).
 * Guarantees Number.isInteger(deltaPx) and marginLeftPx === 0 (never -0) when unexpanded.
 */
export function computeBreakoutDecision(
  geom: PaneGeometry,
  ctx: BreakoutContextInput
): BreakoutDecision {
  const proseWidth = Math.max(0, geom.proseRight - geom.proseLeft);
  const leftBound =
    geom.gutterRight !== null
      ? Math.max(
          geom.paneLeft + geom.edgeGutterPx,
          geom.gutterRight + CM_GUTTER_CLEARANCE_PX
        )
      : geom.paneLeft + geom.edgeGutterPx;
  const rightBound = geom.paneRight - geom.edgeGutterPx;

  const deltaLeft = Math.max(0, geom.proseLeft - leftBound);
  const deltaRight = Math.max(0, rightBound - geom.proseRight);
  const maxCapHalf =
    geom.maxBreakoutWidthPx > 0
      ? Math.max(0, (geom.maxBreakoutWidthPx - proseWidth) / 2)
      : Number.POSITIVE_INFINITY;

  const canBreakout =
    ctx.breakoutEnabled &&
    !ctx.isNested &&
    geom.noteOverride !== "no-breakout" &&
    proseWidth > 0;

  const deltaMax = canBreakout
    ? Math.max(0, Math.floor(Math.min(deltaLeft, deltaRight, maxCapHalf)))
    : 0;

  const desiredDelta =
    geom.noteOverride === "table-full"
      ? deltaMax
      : Math.ceil(Math.max(0, ctx.desiredWidthPx - proseWidth) / 2);

  const deltaPx = Math.max(0, Math.min(deltaMax, desiredDelta));
  const proseRounded = Math.round(proseWidth);
  const targetWidthPx = proseRounded + 2 * deltaPx;
  const availableWidthPx = proseRounded + 2 * deltaMax;
  // L-007: avoid JS -0 when deltaPx === 0
  const marginLeftPx = deltaPx === 0 ? 0 : -deltaPx;
  const isOverflowingX = ctx.tableMinWidthPx > targetWidthPx;
  const scrollBranch = resolveFreezeViewportDecision(
    isOverflowingX,
    ctx
  ).scrollBranch;

  return {
    shouldBreakout: deltaPx > 0,
    proseWidthPx: proseRounded,
    availableWidthPx,
    deltaPx,
    targetWidthPx,
    marginLeftPx,
    isOverflowingX,
    scrollBranch,
  };
}
