---
trigger: model_decision
description: Apply when implementing or reviewing Reading View / CM6 Live Preview DOM pipelines, breakout geometry, freeze/scroll CSS, modals, E-Ink styles, Settings UI, or Playwright visual checks.
---

# Obsidian DOM Contracts, 6 Gate-0 Seam Locks & UI Charter

## 1. Dual-Pipeline DOM Contract (Reading View vs CM6 Live Preview)
- **Reading View Stateless 2-Layer Host (`Seam Lock #2`)**:
  - Build `div.el-table.rmd-table-host > div.rmd-table-scroll > table.rmd-sized` **once** per table so `ResizeObserver` switches `.rmd-scroll-none` / `.rmd-scroll-x` / `.rmd-scroll-2d` via O(1) class toggles (zero DOM re-parenting on resize).
  - Enforce `.rmd-table-host { position: relative; overflow: visible !important; margin-top: 24px; }` and `table.rmd-sized { display: table; overflow: visible; }` so theme `overflow-x: auto` never clips the `top: -21px` T6 hover pill (`QC-07`, `L-021`) or hijacks sticky `thead th` (`P-03`).
  - Keep post-processor idempotent (`data-rmd-processed="1"`) for full-doc Export to PDF calls; skip breakout when `el.closest(".print")` and reset breakout/sticky/overlays under BOTH `@media print` and `.print`.
- **CM6 Live Preview Lossless Boundary (`Seam Lock #3` + Redline R3)**:
  - NEVER inject `<colgroup>`, NEVER wrap `table.table-editor`, NEVER mutate children of `.table-cell-wrapper`.
  - Write `width`/`minWidth` only on first-row cells + `table.style.minWidth`; apply breakout directly on `.cm-embed-block.cm-table-widget` (marker `.rmd-lp-table-host`) so `.table-col-btn`, `.table-row-btn`, and drag handles move in lockstep.
  - Restrict `MutationObserver` to `{ childList: true, subtree: true }` with `isApplying` re-entrancy lock + content/geometry fingerprint + **`:focus-within` freeze** + single-`rAF` `focusout` refresh.
  - **NEVER clamp Live Preview to `max-height: 75vh`** (`.rmd-scroll-2d` is strictly Reading View & Fullscreen Modal only).

## 2. Geometry, Sticky Truth Table & Modal Formulas
- **4K Integer-Pixel Symmetry (`D-007`)**: Compute `deltaPx = Math.floor(...)`, `targetWidthPx = Math.round(proseWidth) + 2 * deltaPx`, `marginLeftPx = -deltaPx` (`Number.isInteger`). Respect `28px` pane edge gutter, `.cm-gutters` (`R_gutters + 16px`), and `>= 2px` resize hysteresis. Nested tables (`.callout`, `blockquote`, `li`, `.hover-popover`, `.markdown-embed`, `.canvas-node`) NEVER break out.
- **Deterministic `stickyHeaderMode` Truth Table (`Seam Lock #3`)**:
  - `"off"`: no `.rmd-sticky-head`; fitting -> `.rmd-scroll-none`, overflowing -> `.rmd-scroll-x`.
  - `"smart"`: fitting -> `.rmd-scroll-none` + `.rmd-sticky-head`; overflowing `< threshold` -> `.rmd-scroll-x`; overflowing `>= threshold` -> `.rmd-scroll-2d` + `.rmd-sticky-head` (+ `.rmd-has-sticky-col` if `col0.minPx <= 220 && !hasSpan && stickyFirstColumnOnOverflow`).
  - `"always"`: fitting -> `.rmd-scroll-none` + `.rmd-sticky-head`; ANY overflowing table (Reading View) -> `.rmd-scroll-2d` + `.rmd-sticky-head`.
  - Use `border-collapse: separate; border-spacing: 0;` with single-edge cell borders on all sticky tables (`P-04`).
- **Outer-`min()` Fullscreen Modal Width (`Seam Lock #1`)**:
  - ALWAYS use `width: min(94vw, max(720px, var(--rmd-modal-target-w, 94vw)));` (`--rmd-modal-target-w: ${Math.round(totalIdealPx) + 64}px`), `height: 90vh;`. NEVER use `clamp(960px, val, 94vw)` (overflows `390px`/`768px` viewports!).
- **Settings `0` ("无上限") Control Pairing (`Seam Lock #4`)**:
  - Pair the `960–3200` `maxBreakoutWidthPx` slider with an explicit companion `无上限` toggle/button (range inputs cannot emit `0`). For `deviceMaxBreakoutWidthPx`, support empty = `null` (继承全库), `0` = 无上限, and `960–3200`.

## 3. Z-Index Budget (`< 10` In-Pane) & UX / E-Ink Charter
- **In-Pane Z-Index Ladder**: `tbody td.rmd-sticky-col: 1` < `thead th: 2` < `thead th.rmd-sticky-col: 3` (opaque bg) < T5 shadows `::before`/`::after: 4` (`pointer-events: none`) < T6 `.rmd-hover-actions: 5` (`top: -21px; right: 6px;`, coarse `top: -28px`). Fullscreen/Mermaid modals inherit Obsidian `--layer-modal: 50`.
- **Subtraction UX**: Zero persistent toolbars, zero `X rows × Y cols` badges (even in modal header), single authoritative `×` close button (hide Obsidian's duplicate `.modal-close-button`), plain Chinese Settings labels.
- **E-Ink (`body.rmd-eink-mode`)**: `#FFFFFF` canvas, `#000000` ink, `#D6E8FF` header, `2px`/`1.5px` solid black borders, `-webkit-font-smoothing: none`, zero shadows/transitions/zebra, BOOX-safe pastel+black badges (never white text on dark fill).
- **Shared Text Extraction**: T6 sort & TSV MUST reuse `extractCellVisibleText()` from `src/table/sizer.ts` so `.katex-mathml`, `.cm-formatting`, and `.rmd-sort-icon` are excluded.
