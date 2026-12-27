# UI/UX & Visual Design Contract: Obsidian Readable MD (`readable-md`)

> **Document Path**: `docs/DESIGN.md`  
> **Companion Specs**: [01_obsidian_readable_md_architecture_and_design.md](./01_obsidian_readable_md_architecture_and_design.md) · [02_upstream_research_and_contracts.md](./02_upstream_research_and_contracts.md)  
> **Design Lineage**: `notesync` UX Constitution (`07_reader_ux_principles_and_design_preferences.md`), `notesync` `eink.css` (`D-029` / `L-049`–`L-051`), and Obsidian Native CSS Custom Properties  
> **Target Compatibility (`D-006` / `D-007`)**: **Primary Active Desktop Runtime — Obsidian `v1.16.x` on 4K Desktop Displays** (`2560×1440 @ 1.5x` / `3840×2160`, native `app.loadLocalStorage`/`saveLocalStorage`, `DeferredView`, `.bases-view`, `scrollbar-width: thin`, `text-wrap: pretty/balance`, `text-autospace: normal`); backward-compatible to **`minAppVersion: "1.5.0"`** with defensive `DeviceStorageAdapter` fallback and hard-floored for **Onyx Boox Nova3 Color (`Android 10 WebView / Chromium 85.0.4178.0`)**  
> **Status**: MISSION I Gate 0 Deliverable (Engineering-Ready Design Contract)

---

## 1. Stitch Visual Baseline Registry

Dedicated Google Stitch project generated via `@google/stitch` CLI (`GEMINI_3_8_FLASH`) to anchor spatial hierarchy, proportion balance, and visual restraint across Light, Dark, and E-Ink surfaces.

- **Stitch Project**: `Obsidian Readable MD UI Spec`
- **Project ID**: `projects/2590296563979734586`
- **Canonical Project URL**: [https://stitch.google.com/projects/2590296563979734586](https://stitch.google.com/projects/2590296563979734586)
- **Auto-Synthesized Stitch Design System**: `Obsidian Native Utility` (subtraction-first desktop utility rules)

| # | Screen Title | Screen ID | Mode / Surface | Canonical Stitch Canvas URL | Visual Contract Anchored |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **01** | `Obsidian Readable MD 设置面板` | `9ce50228cf82428d8d76a4956a251578` | Desktop Light (`2560×2048`) | [Open Screen 01](https://stitch.google.com/projects/2590296563979734586?node-id=9ce50228cf82428d8d76a4956a251578) | Settings Tab split: top live device status pill + warm-amber scoped **本机屏幕专属档案 (`localStorage`)** vs cool-slate scoped **跨设备全库共享设置 (`data.json`)**, clean hairline rows, zero box-in-box cards. |
| **02** | `Obsidian 桌面端阅读视图 — 双模态排版与对称破栏宽表` | `9c4e7215cb8a4fd082cd2d86c3da6f3c` | Desktop Light (`2560×2048`) | [Open Screen 02](https://stitch.google.com/projects/2590296563979734586?node-id=9c4e7215cb8a4fd082cd2d86c3da6f3c) | Dual-Modal Width: `700px` prose column + `1080px` symmetrical breakout 7-col CJK/code/numeric table + subtle right overflow fade + floating top-right hover `[⤢ \| TSV]` pill + narrow 3-col stay-in-column contrast. |
| **03** | `多端排版引擎与设备适配矩阵 — 全屏表格检视模态框` | `ed5c074a64fa481ab844f23db74535ae` | Desktop Dark (`2560×2048`) | [Open Screen 03](https://stitch.google.com/projects/2590296563979734586?node-id=ed5c074a64fa481ab844f23db74535ae) | Dark Mode `94vw × 90vh` Fullscreen Table Inspection Modal: minimal `44px` header (`title` + `复制 TSV` + `× Esc`), zero stat badges, 2D frozen sticky header + sticky 1st column corner intersection + right cast scroll shadow. |
| **04** | `Boox Nova3 Color 墨水屏高对比阅读视图` | `421ab3a6e7a04a9bba0fdb136579728d` | E-Ink Tablet (`2560×2062`) | [Open Screen 04](https://stitch.google.com/projects/2590296563979734586?node-id=421ab3a6e7a04a9bba0fdb136579728d) | Boox Nova3 Color E-Ink reading surface: pure `#FFFFFF` canvas, pure `#000000` ink, `#D6E8FF` header tint, `2px`/`1.5px` `#000000` gridlines, BOOX-safe `[!tip]` Callout (`#D4F3DF`/`#137A3A`), zero shadows/animations. |

> [!NOTE]
> **Quarantine & Zero-CDN Rule**: Stitch screens are strictly **visual proportion and layout references** hosted on Stitch Canvas. Production `styles/styles.css` is authored 100% natively with Obsidian CSS variables and zero external CDN assets, zero Tailwind runtime, and zero remote fonts. *(Under Stitch API-key auth, direct `:download` binary fetches return HTTP 401; all 4 screens were verified via `stitch generate screen`, `stitch get screen`, and `stitch url screen`, and MISSION II Playwright renders the live local Obsidian DOM harness for pixel-level visual verification.)*

---

## 2. Non-Negotiable UX Philosophy & Hard CSS Constraints

### 2.1 Five Binding Design Rules

1. **Subtraction Over Addition (`07_reader_ux_principles_and_design_preferences.md`)**:
   - **ZERO** persistent toolbars above or below tables.
   - **ZERO** `"X 行 × Y 列"` / `"8 rows × 7 cols"` stat noise badges anywhere (including inside the Fullscreen Modal header).
   - **ZERO** decorative box-in-box wrapper cards or drop shadows around inline prose tables.
   - **ZERO** internal engineering jargon in primary Settings labels (never expose `"MutationObserver"`, `"P85 Quantile"`, `"ResizeObserver"`, or raw `"appId"` keys as primary UI labels; write plain human Chinese descriptions).
2. **Obsidian-Native First**:
   - Every Light and Dark surface MUST reference Obsidian native CSS variables (`--background-primary`, `--background-secondary`, `--background-modifier-border`, `--text-normal`, `--text-muted`, `--interactive-accent`, `--table-*`, `--scrollbar-*`) as its primary value, paired with calibrated fallback values for bare themes and the MISSION II Playwright visual harness.
3. **Dual-Modal Symmetrical Width & 4K Integer-Pixel Crispness (`D-007`)**:
   - Prose paragraphs, headings, lists, and narrow 2–3 column tables (`W_ideal <= W_prose`) stay locked inside Obsidian's `--file-line-width` (`width: 100%; margin-left: 0;`).
   - Wide tables and Mermaid diagrams (`W_ideal > W_prose`) expand symmetrically around the exact vertical center axis of the prose column (`|center(table) - center(prose)| <= 1px`), bounded by bilateral pane edge gutters (`28px`), `.cm-gutters` clearance (`R_gutters + 16px`), and `effectiveMaxBreakoutWidthPx` (default `1440px`, configurable up to `3200px` or `0` = uncapped on 4K displays via vault or device-local override).
   - **Integer/DPR-Crisp Symmetry (`D-007`)**: Single-side expansion MUST snap via `deltaPx = Math.floor(Math.min(deltaLeft, deltaRight, (W_cap - W_prose) / 2))` and `targetWidthPx = W_prose + 2 * deltaPx` (`marginLeftPx = -deltaPx`) so negative margins never land on `.5px` subpixel offsets that blur `1px` borders on 4K fractional DPR (`125%` / `150%` / `200%`).
   - **NEVER** use `100vw` (`calc(50% - 50vw)`) and **NEVER** set `container-type: inline-size` on `.markdown-preview-view` or `.cm-scroller`.
4. **E-Ink High-Contrast Discipline (`notesync` `eink.css` / `D-029`)**:
   - Pure `#FFFFFF` canvas, pure `#000000` ink (even for muted/faint text), `#D6E8FF` Kaleido-safe table header tint, `2px` header/outer + `1.5px` body `#000000` solid grid borders, `-webkit-font-smoothing: none`, zero `box-shadow`, zero `text-shadow`, zero `backdrop-filter`, zero `transition`, zero `animation`, zero zebra gray striping.
   - **BOOX Font-Darkening Rule (`L-049`)**: Never place white text on a dark colored badge in E-Ink mode; always pair a light pastel fill with pure `#000000` bold text and a `2px` saturated border.
5. **Chromium `85.0.4178.0` Hard CSS Banlist (`L-049` / `L-050`)**:
   - **STRICTLY BANNED in `styles/styles.css`**:
     - `@layer` (Chrome 99+) — keep `styles.css` completely unlayered.
     - `:has()` (Chrome 105+) — use explicit JS-stamped classes (`.rmd-table-headerless`, `.rmd-has-overflow-x`, `.rmd-props-compact`).
     - `:is()` and `:where()` (Chrome 88+) — write explicit comma-separated selectors.
     - `light-dark()` (Chrome 123+) — derive from Obsidian `--*` tokens + `.theme-light` / `.theme-dark` / `body.rmd-eink-mode`.
     - `inset:` shorthand (Chrome 87+) — always write explicit `top`, `right`, `bottom`, `left`.
     - `overflow-x: clip` (Chrome 90+) — use explicit T3 3-branch state classes (`.rmd-scroll-none` / `.rmd-scroll-x` / `.rmd-scroll-2d`).
   - **Mandatory `@supports` Progressive Guards**:
     - `@supports (text-autospace: normal)` (Chrome 140+)
     - `@supports (text-wrap: pretty)` (Chrome 117+)
     - `@supports (text-wrap: balance)` (Chrome 114+)
     - `@supports (scrollbar-width: thin)` (Chrome 121+) paired with `@supports not (scrollbar-color: auto)` `::-webkit-scrollbar` fallback (`6px` rounded thumb, transparent track).

---

## 3. Complete Design Token Table (Obsidian Variables -> Light / Dark / E-Ink / Print)

All plugin custom properties use the `--rmd-*` namespace, scoped to `body` (with `.theme-light`, `.theme-dark`, `body.rmd-eink-mode`, and `@media print` / `.print` overrides). Light & Dark fallback hexes match Obsidian's official default neutral palette (`--color-base-00` through `--color-base-100`).

### 3.1 Core Surfaces, Ink & Interactive Tokens

| Plugin Token | Obsidian Native Primary Binding | Light Fallback (`.theme-light`) | Dark Fallback (`.theme-dark`) | E-Ink Mode (`body.rmd-eink-mode`) | Print (`@media print` & `.print`) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `--rmd-bg-primary` | `var(--background-primary, ...)` | `#ffffff` | `#1e1e1e` | `#ffffff` (`!important`) | `#ffffff` |
| `--rmd-bg-secondary` | `var(--background-secondary, ...)` | `#f6f6f6` | `#262626` | `#ffffff` (`!important`) | `#f5f5f5` |
| `--rmd-border-color` | `var(--background-modifier-border, ...)` | `#e0e0e0` | `#363636` | `#000000` (`!important`) | `#333333` |
| `--rmd-text-normal` | `var(--text-normal, ...)` | `#222222` | `#dadada` | `#000000` (`!important`) | `#000000` |
| `--rmd-text-muted` | `var(--text-muted, ...)` | `#5c5c5c` | `#a3a3a3` | `#000000` (`!important`) | `#333333` |
| `--rmd-text-faint` | `var(--text-faint, ...)` | `#888888` | `#777777` | `#000000` (`!important`) | `#444444` |
| `--rmd-accent` | `var(--interactive-accent, ...)` | `#6b5ce7` | `#8b7cf6` | `#0d5bd9` (`!important`) | `#000000` |
| `--rmd-focus-ring` | `var(--interactive-accent, ...)` | `2px solid #6b5ce7` | `2px solid #8b7cf6` | `3px solid #0d5bd9` | `none` |
| `--rmd-font-text` | `var(--font-text, ...)` | System Sans + PingFang SC / Noto Sans CJK SC | Same | Same (`-webkit-font-smoothing: none`) | Same |
| `--rmd-font-mono` | `var(--font-monospace, ...)` | JetBrains Mono / ui-monospace / Consolas | Same | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | Same |

### 3.2 Smart Table & Sticky Viewport Tokens

| Plugin Token | Obsidian Native Primary Binding | Light Fallback | Dark Fallback | E-Ink Mode (`body.rmd-eink-mode`) | Print (`@media print` & `.print`) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `--rmd-table-bg` | `var(--table-background, var(--background-primary, ...))` | `#ffffff` | `#1e1e1e` | `#ffffff` | `#ffffff` |
| `--rmd-table-header-bg` | `var(--table-header-background, var(--background-secondary, ...))` | `#f5f6f8` | `#272727` | `#d6e8ff` (`!important`) | `#efefef` |
| `--rmd-table-header-hover` | `var(--table-header-background-hover, var(--background-modifier-hover, ...))` | `#eceff3` | `#303030` | `#d6e8ff` (no hover flash) | `#efefef` |
| `--rmd-table-sticky-col-bg` | `var(--table-background, var(--background-primary, ...))` | `#fbfbfc` (opaque!) | `#232323` (opaque!) | `#ffffff` | `#ffffff` |
| `--rmd-table-corner-bg` | `var(--table-header-background, var(--background-secondary, ...))` | `#eef0f4` (opaque!) | `#2b2b2b` (opaque!) | `#d6e8ff` | `#efefef` |
| `--rmd-table-row-alt-bg` | `var(--table-row-alt-background, ...)` | `rgba(0, 0, 0, 0.022)` | `rgba(255, 255, 255, 0.022)` | `#ffffff` (zero dithering!) | `transparent` |
| `--rmd-table-row-hover-bg` | `var(--table-row-background-hover, ...)` | `rgba(0, 0, 0, 0.032)` | `rgba(255, 255, 255, 0.05)` | `#ffffff` (zero jitter!) | `transparent` |
| `--rmd-table-border-color` | `var(--table-border-color, var(--background-modifier-border, ...))` | `#dcdee2` | `#383838` | `#000000` (`!important`) | `#444444` |
| `--rmd-table-border-width` | `var(--table-border-width, 1px)` | `1px` | `1px` | `1.5px` (`!important`) | `1px` |
| `--rmd-table-header-border-w` | `var(--table-border-width, 1px)` | `1px` | `1px` | `2px` (`!important`) | `1.5px` |
| `--rmd-table-header-weight` | `var(--table-header-weight, 600)` | `600` | `600` | `800` (`!important`) | `700` |
| `--rmd-table-text-size` | `var(--table-text-size, 0.92em)` | `14px` (`0.92em`) | `14px` (`0.92em`) | `0.90em` (min `16px` readable) | `9.5pt` |
| `--rmd-table-line-height` | `var(--table-line-height, 1.55)` | `1.55` | `1.55` | `1.62` | `1.45` |

### 3.3 Micro-Actions, Overflow Shadows, Scrollbars & Semantic Scope Badges

| Plugin Token | Obsidian Native Primary Binding | Light Fallback | Dark Fallback | E-Ink Mode (`body.rmd-eink-mode`) | Print (`@media print` & `.print`) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `--rmd-overflow-shadow` | Edge fade gradient (`12px`) | `rgba(15, 23, 42, 0.10)` -> `transparent` | `rgba(0, 0, 0, 0.42)` -> `transparent` | `none` (`display: none`) | `none` (`display: none`) |
| `--rmd-sticky-col-shadow` | Right cast shadow on pinned col 1 (`8px`) | `rgba(15, 23, 42, 0.08)` -> `transparent` | `rgba(0, 0, 0, 0.36)` -> `transparent` | `none` (uses `2px solid #000000` border) | `none` |
| `--rmd-pill-bg` | Translucent hover pill fill | `rgba(255, 255, 255, 0.94)` | `rgba(35, 35, 35, 0.94)` | `#ffffff` (opaque) | `display: none` |
| `--rmd-pill-border` | `var(--background-modifier-border, ...)` | `#d0d7de` | `#464646` | `2px solid #000000` | `display: none` |
| `--rmd-pill-shadow` | Subtle elevation | `0 2px 6px rgba(15, 23, 42, 0.08)` | `0 2px 8px rgba(0, 0, 0, 0.45)` | `none` (`!important`) | `none` |
| `--rmd-resizer-line` | `T7` `1px`/`2px` header seam guide line | `var(--interactive-accent, #6b5ce7)` | `var(--interactive-accent, #8b7cf6)` | `#000000` (`!important`, `2px` solid) | `none` (`display: none`) |
| `--rmd-resizer-grip` | `T7` `4px × 18px` tactile grip capsule | `var(--interactive-accent, #6b5ce7)` | `var(--interactive-accent, #8b7cf6)` | `#0d5bd9` (`!important`, `1px solid #000000`) | `none` (`display: none`) |
| `--rmd-scrollbar-track` | `var(--scrollbar-bg, transparent)` | `transparent` | `transparent` | `#ffffff` | `none` |
| `--rmd-scrollbar-thumb` | `var(--scrollbar-thumb-bg, ...)` | `rgba(34, 34, 34, 0.18)` | `rgba(218, 218, 218, 0.20)` | `#000000` | `none` |
| `--rmd-scrollbar-thumb-hover` | `var(--scrollbar-active-thumb-bg, ...)` | `rgba(34, 34, 34, 0.36)` | `rgba(218, 218, 218, 0.38)` | `#000000` | `none` |
| `--rmd-scope-local-bg / fg / border` | Settings **本机屏幕专属** scope pill | `#fef3c7` / `#92400e` / `#f59e0b` | `#3b2608` / `#fde68a` / `#d97706` | `#ffe5c2` / `#000000` / `2px #c96a00` | `#ffffff` / `#000000` / `#000000` |
| `--rmd-scope-sync-bg / fg / border` | Settings **跨设备全库共享** scope pill | `#e9f1fa` / `#1f4f82` / `#9fc0e6` | `#192940` / `#8bc0fa` / `#355887` | `#d6e8ff` / `#000000` / `2px #0d5bd9` | `#ffffff` / `#000000` / `#000000` |
| `--rmd-code-bg` / `--rmd-code-border` | `var(--code-background, ...)` | `#f4f4f6` / `transparent` | `#282a30` / `transparent` | `#f2f2f2` / `1px solid #bbbbbb` (`pre`: `#f5f5f5` / `2px solid #000000`) | `#f5f5f5` / `1px solid #cccccc` |

### 3.4 BOOX Nova3 Color E-Ink Semantic Continuity Palette (Inherited Verbatim from `notesync` `eink.css`)

Used when `body.rmd-eink-mode` is active across Callouts, Settings badges, links, and Mermaid SVG containers:

| Semantic Role | Pastel Surface Fill | Ink Color (Bold 700–800) | Border (`2px solid`) | Application |
| :--- | :---: | :---: | :---: | :--- |
| **Primary / Info / Table Header** | `#D6E8FF` | `#000000` | `#0D5BD9` (table `th` uses `#000000`) | Table headers, synced scope badge, `[!note]`/`[!info]` callouts, focus outline (`3px solid #0D5BD9`) |
| **Success / Tip** | `#D4F3DF` | `#000000` | `#137A3A` | `[!tip]`/`[!success]` callouts, copy-confirmed state |
| **Warning / Device-Local** | `#FFE5C2` | `#000000` | `#C96A00` | Device-local scope badge, `[!warning]`/`[!caution]` callouts |
| **Danger / Error** | `#FAD8D8` | `#000000` | `#C62828` | `[!danger]`/`[!error]` callouts |
| **Secondary / Quote** | `#ECDCF9` | `#000000` | `#6A329F` | `[!example]`/`[!quote]` callouts |

### 3.5 AI Review Annotation & 6-Intent Semantic Tokens (`A1`–`A4`, Light / Dark / E-Ink `L-049` / Print)

All 6 AI-actionable intents carry distinct, accessible color semantics while obeying **`L-049`** in E-Ink mode (Kaleido-safe pastel fill + pure `#000000` bold ink + `2px solid` saturated border — NEVER white text on dark fill!):

| Token / Intent | Chinese Label | Light (`fg` / `bg` / `border`) | Dark (`fg` / `bg` / `border`) | E-Ink (`L-049`: `bg` / `fg` / `2px border`) | Print (`@media print` & `.print`) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `--rmd-ann-modify-*` (`MODIFY`) | `修改` | `#b45309` / `#fef3c7` / `#f59e0b` | `#fbbf24` / `#3d2809` / `#d97706` | `#ffe5c2` / `#000000` / `2px #c96a00` | `transparent` / `inherit` / `none` |
| `--rmd-ann-add-*` (`ADD`) | `补充` | `#15803d` / `#dcfce7` / `#22c55e` | `#4ade80` / `#0c2e1a` / `#16a34a` | `#d4f3df` / `#000000` / `2px #137a3a` | `transparent` / `inherit` / `none` |
| `--rmd-ann-delete-*` (`DELETE`) | `删除` | `#b91c1c` / `#fee2e2` / `#ef4444` | `#f87171` / `#3b1114` / `#dc2626` | `#fad8d8` / `#000000` / `2px #c62828` | `transparent` / `inherit` / `none` |
| `--rmd-ann-elaborate-*` (`ELABORATE`) | `细化` | `#1d4ed8` / `#dbeafe` / `#3b82f6` | `#60a5fa` / `#102442` / `#2563eb` | `#d6e8ff` / `#000000` / `2px #0d5bd9` | `transparent` / `inherit` / `none` |
| `--rmd-ann-restructure-*` (`RESTRUCTURE`) | `重构` | `#6d28d9` / `#ede9fe` / `#8b5cf6` | `#a78bfa` / `#251646` / `#7c3aed` | `#ecdcf9` / `#000000` / `2px #6a329f` | `transparent` / `inherit` / `none` |
| `--rmd-ann-question-*` (`QUESTION`) | `提问` | `#0f766e` / `#ccfbf1` / `#14b8a6` | `#2dd4bf` / `#0c2c2b` / `#0d9488` | `#d5f5f0` / `#000000` / `2px #0f766e` | `transparent` / `inherit` / `none` |
| `--rmd-ann-drawer-bg` | Drawer Surface | `var(--background-secondary, #f8f9fb)` | `var(--background-secondary, #232326)` | `#ffffff` (`!important`) | `display: none` |
| `--rmd-ann-card-bg` | Card Surface | `var(--background-primary, #ffffff)` | `var(--background-primary, #1e1e21)` | `#ffffff` (`!important`) | `display: none` |
| `--rmd-ann-bubble-shadow` | Bubble Elevation | `0 6px 20px rgba(15, 23, 42, 0.14)` | `0 8px 24px rgba(0, 0, 0, 0.52)` | `none` (`!important`) | `display: none` |

---

## 4. Z-Index Layering Hierarchy & Stacking Context Contract

All plugin z-index levels MUST strictly obey Obsidian's official layer ladder (`docs.obsidian.md`) so in-document sticky cells, scroll shadows, and hover micro-actions **never** eclipse Obsidian chrome, CM6 handles, popovers, modals, or tooltips.

### 4.1 Complete Z-Index Stack Map

| Layer Scope | Element / Selector | Exact `z-index` | Rationale & Collision Guard |
| :--- | :--- | :---: | :--- |
| **Obsidian Global Chrome** *(Reference — Do Not Override)* | `--layer-dragged-item` | `80` | Drag ghosts |
| | `--layer-tooltip` | `70` | Native tooltips |
| | `--layer-menu` | `65` | Context menus |
| | `--layer-notice` | `60` | Obsidian `Notice` toasts |
| | `--layer-modal` | `50` | **Fullscreen Table Modal (T6), Mermaid Zoom Modal (M1) & Quick Annotation Modal (A4)** inherit this natively via `obsidian.Modal` |
| | `--layer-slides` | `45` | Slides |
| | `--layer-popover` | `30` | Page preview hover popovers & CM6 wikilink autocomplete |
| | `--layer-status-bar` | `15` | Status bar |
| | `--layer-sidedock` | `10` | Left/Right sidebars & pane resize handles |
| | `--layer-cover` / `.view-header` | `5` (sibling above scroll container) | `.view-header` is a flex sibling outside `.markdown-preview-view` / `.cm-scroller`, so in-pane `z-index: 1..9` never overlaps the pane header |
| **Plugin In-Pane Ladder** *(Strictly `< 10`)* | `.rmd-ann-bubble`, `.rmd-ann-popover` (`A3` Review Mode 6-intent selection bubble & composer popover) | **`9`** | Highest active in-pane overlay (`< --layer-sidedock: 10` and `< --layer-popover: 30`); guarantees selection bubble & comment composer always paint unclipped above sticky `th` (`2`/`3`), T5 shadows (`4`), T6 pill (`5`), T7 resizer (`6`), leaf micro-pill (`7`), and overlay drawer (`8`). |
| | `.rmd-ann-drawer.rmd-ann-drawer--overlay` (`A3` collapsible drawer in `< 900px` narrow leaf overlay mode) | **`8`** | Overlays narrow reading panes cleanly (`< --layer-sidedock: 10`) while yielding to active bubble/popover (`9`); in desktop `>= 900px` mode the drawer participates as a normal flex sibling beside `.markdown-preview-view`. |
| | `.rmd-ann-pill` (`A3` discreet top-right leaf micro-pill `✎ 批注`) | **`7`** | Anchored directly to `.markdown-reading-view` (`top: 8px; right: 14px`) outside the scroll flow; sits above table controls (`1`–`6`) while staying below overlay drawer (`8`) and active bubble (`9`). |
| | `.rmd-col-resizer`, `.rmd-lp-resizer-layer` (`T7` header seam splitter) | **`6`** | Sits cleanly above sticky headers (`2`/`3`), T5 fade shadows (`4`), and T6 hover pill (`5`) without overlapping Obsidian chrome (`T7-B` keeps resting/resizing sticky `th` at `2`/`3`). |
| | `.rmd-hover-actions` (Reading View `[⤢ \| TSV]` pill) | **`5`** | Anchored on `.rmd-table-host` at `top: -21px; right: 6px;`; always sits cleanly above resting sticky headers (`2`), sticky corner (`3`), and edge shadows (`4`), while remaining strictly `< --layer-sidedock (10)` and `< --layer-popover (30)`. |
| | `.rmd-table-host::before` & `::after` (T5 left/right fade shadows) | **`4`** | `pointer-events: none`; floats above sticky columns (`1`) and sticky header (`2`) edges without blocking clicks or text selection. |
| | `thead th.rmd-sticky-col` (Top-Left Corner Intersection Cell) | **`3`** | Must sit strictly above BOTH sticky header row (`2`) and sticky first column body (`1`); MUST carry a **100% opaque** `--rmd-table-corner-bg` fill so scrolled headers and cells never bleed through! |
| | `thead th` (Sticky Header Row) | **`2`** | Must sit above sticky first-column body cells (`1`) and normal `tbody` cells (`0`); MUST carry a **100% opaque** `--rmd-table-header-bg` fill. |
| | `tbody td.rmd-sticky-col` (Sticky First Column Body Cells) | **`1`** | Must sit above horizontally scrolled sibling `tbody td` cells (`0`); MUST carry a **100% opaque** `--rmd-table-sticky-col-bg` fill. |
| | Normal `tbody td` | `auto` (`0`) | Base grid layer. |

### 4.2 Stacking Context Safety Rules
- **NEVER** set `isolation: isolate`, `transform`, `filter`, or `container-type` on `.markdown-preview-view`, `.markdown-preview-sizer`, `.cm-scroller`, or `.cm-content` (prevents trapping CM6 autocomplete popovers or breaking native `position: sticky`).
- **Sticky Header Seam DOM-Order Rule (`T7`)**: Because sticky `thead th` (`position: sticky; z-index: 2;`) creates an individual stacking context per cell, later DOM sibling `th[i+1]` paints over `th[i]`'s right overflow. Therefore, Reading View & Fullscreen Modal mount interior seam `i` (`0..N-2`) on **`th[i+1]` at `left: -6px`** so the full `12px` hit zone and `4px × 18px` capsule paint 100% unclipped over both `th[i]` and `th[i+1]`. The sole exception is seam `0` when `th[0]` carries `.rmd-sticky-col` (`z-index: 3 > 2`), where seam `0` mounts on **`th[0]` at `right: -6px`** (`.rmd-col-resizer--right`) so it stays pinned and unclipped above `th[1]`.
- **Live Preview CM6 Handle Safety**: T6 hover pills (`.rmd-hover-actions`) remain **Reading-View-only**. For `T7` manual column resizing in Live Preview, **ZERO** DOM nodes are injected inside `table.table-editor`, `<th>`, or `.table-cell-wrapper`. Instead, a lightweight `.rmd-lp-resizer-layer` (`pointer-events: none; z-index: 6;`) mounts lazily on pointer hover directly on `.cm-embed-block.cm-table-widget` (`.rmd-lp-table-host`, outside `.table-wrapper`), with each `12px` `.rmd-lp-col-resizer` offset `8px` below the top header edge to clear Obsidian's `.table-col-drag-handle` zone, and hides unconditionally while `:focus-within` / `.rmd-lp-editing` is active. Obsidian's native `.table-col-btn`, `.table-row-btn`, `.table-col-drag-handle`, and `.table-row-drag-handle` stay untouched and expand in exact geometric lockstep with `.cm-table-widget`.

---

## 5. Component-Level Visual & Spatial Specifications

### 5.1 Component A — Smart Table Grid, Borders & 4-Tier Cell Typography (`T1` + `T4`)

- **Container Reset on `.rmd-sized` Tables (Gate 0 Seam Lock #2)**:
  - Override Obsidian theme column clamps strictly inside `.rmd-sized`: `--table-column-min-width: 0; --table-column-max-width: none;`.
  - Enforce **`table.rmd-sized { display: table; overflow: visible; width: 100%; font-variant-numeric: tabular-nums; font-size: var(--rmd-table-text-size); line-height: var(--rmd-table-line-height); }`** so theme defaults like `table { display: block; overflow-x: auto; }` never hijack sticky `thead th` (`P-03`).
  - Single-column mobile guard (`P-14`): 1-column tables enforce `tableMinWidthPx = Math.min(totalMinPx, 360)` and CSS `min-width: min(var(--rmd-table-min-w), 100%)` so 390px screens never horizontally overflow.
- **Sticky-Safe Single-Edge Border Geometry (`P-04`)**:
  - Non-sticky tables may use `border-collapse: collapse`.
  - **ALL sticky tables** (`.rmd-scroll-none` with sticky `thead`, `.rmd-scroll-2d`, and Fullscreen Modal tables) MUST use **`border-collapse: separate; border-spacing: 0;`** with explicit single-edge cell borders so Chromium never drops sticky cell borders (and E-Ink retains razor-sharp borders with `box-shadow: none !important`):
    - Table outer top & left edge: `border-top: var(--rmd-table-border-width) solid var(--rmd-table-border-color); border-left: var(--rmd-table-border-width) solid var(--rmd-table-border-color);`
    - Every `th` and `td`: `border-right: var(--rmd-table-border-width) solid var(--rmd-table-border-color); border-bottom: var(--rmd-table-border-width) solid var(--rmd-table-border-color); border-top: 0; border-left: 0;`
    - In E-Ink mode, `thead th` increases bottom border to `2px solid #000000` and table outer border uses `2px solid #000000`; pinned first column `th.rmd-sticky-col` / `td.rmd-sticky-col` gets `border-right: 2px solid #000000` (or `1.5px solid var(--rmd-border-color)` in Light/Dark) to make the frozen seam unmistakable!
  - **Headerless Table Border Parity (`L-046` / Chromium 85)**: Instead of `:has(> thead)`, JS stamps `.rmd-table-headerless` on headerless tables; CSS guarantees clean top border continuity on `tbody tr:first-child td`.
- **Cell Padding & Alignment Matrix**:
  - `th`: `padding: 9px 12px` (E-Ink: `8px 10px`), `vertical-align: middle`, `font-weight: var(--rmd-table-header-weight)`, `white-space: nowrap`, `background-color: var(--rmd-table-header-bg)`.
  - `th.rmd-wrap-th` (header visual units `> 18`): `white-space: normal; word-break: keep-all; overflow-wrap: break-word;`.
  - `td`: `padding: 8px 12px` (E-Ink: `7px 10px`), `vertical-align: top`, `overflow-wrap: break-word; word-break: normal;`.
  - `td.rmd-col-compact` (Tier 1 `maxUnits <= 11`): `white-space: nowrap;`.
  - `td.rmd-col-short` (Tier 1 `11 < maxUnits <= 12` & Tier 2): `word-break: keep-all; overflow-wrap: break-word;`.
  - `th.rmd-col-numeric`, `td.rmd-col-numeric` (T4 auto numeric): `text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums;`.
  - Inline code inside tables (`table.rmd-sized code`): `overflow-wrap: anywhere; word-break: normal;` — forces `>= 22`-char paths/identifiers to wrap safely inside their own `>= 168px` column rather than pushing adjacent short CJK columns into 1-char vertical lines!
  - Frontmatter override `.rmd-table-nowrap table.rmd-sized th, .rmd-table-nowrap table.rmd-sized td`: `white-space: nowrap;`.

### 5.2 Component B — Symmetrical Breakout, 3-Branch Freeze Viewport & Overflow Fade (`T2` + `T3` + `T5`)

#### Reading View Stateless 2-Layer Host & Three Explicit Scroll/Sticky Branches (Gate 0 Seam Locks #2 & #3)

Reading View mounts a single stable structure once — **`div.el-table.rmd-table-host > div.rmd-table-scroll > table.rmd-sized`** — so `ResizeObserver` switches scroll modes via pure O(1) class toggles (zero DOM re-parenting on resize). The outer host enforces **`.rmd-table-host { position: relative; overflow: visible !important; margin-top: 24px; }`** so Obsidian/theme `overflow-x: auto` never clips the `top: -21px` T6 hover pill (`QC-07`, `L-021`) or hijacks native sticky `thead th` (`P-03`).

| State Class on `.rmd-table-host` | Trigger Condition (`stickyHeaderMode: "smart"`) | Inner `.rmd-table-scroll` Overflow | Sticky Behavior | Overflow Shadows (`T5`) |
| :--- | :--- | :--- | :--- | :---: |
| **`.rmd-scroll-none`** | Fits inside breakout target width (`tableMinWidthPx <= targetWidthPx`) — ~85% of tables | `overflow: visible` (no horizontal scroll context!) | `thead th { position: sticky; top: 0; }` sticks natively to `.markdown-preview-view`! | Hidden |
| **`.rmd-scroll-x`** | Overflows breakout (`tableMinWidthPx > targetWidthPx`) AND `bodyRowCount < tallMatrixRowThreshold` (default `< 18`) | `overflow-x: auto; overflow-y: visible;` | No vertical height trap (`max-height: none`); smooth horizontal scrolling | Active (`::before`/`::after` on non-scrolling `.rmd-table-host`) |
| **`.rmd-scroll-2d`** | Overflows breakout AND `bodyRowCount >= tallMatrixRowThreshold` (default `>= 18`; or any overflow when `stickyHeaderMode: "always"`) | `max-height: 75vh; overflow: auto;` *(Reading View & Fullscreen Modal ONLY — NEVER clamp CM6 Live Preview `.cm-table-widget` vertically!)* | **2D Freeze**: `thead th { position: sticky; top: 0; }` AND (when `colSpecs[0].minPx <= 220 && !hasSpan && stickyFirstColumnOnOverflow`) `th:first-child, td:first-child` get `.rmd-sticky-col` (`position: sticky; left: 0;`) | Active (`::before` anchored at `left: var(--rmd-sticky-col-w, 0px)` so left shadow casts right of col 1!) |

#### Visual Specs for Breakout, Row Guides & Edge Shadows
- **Symmetrical Breakout CSS Variables** (written by `BreakoutLayoutEngine` on `.rmd-table-host` or `.cm-embed-block.cm-table-widget`):
  - When `shouldBreakout === true`: `width: var(--rmd-breakout-width); max-width: none; margin-left: var(--rmd-breakout-margin-left); margin-right: 0; box-sizing: border-box;` (with `margin-left <= 0`, strictly collinear with prose center axis).
  - When `shouldBreakout === false` (narrow table, nested block, `.rmd-no-breakout`, or Readable Line Length OFF): inline custom properties removed -> native `width: 100%; margin-left: 0;`.
- **T5 Horizontal Overflow Fade Shadows**:
  - Anchored strictly on the **non-scrolling** `.rmd-table-host` (`position: relative;`) using `::before` (left fade) and `::after` (right fade) so shadows stay pinned to viewport edges while inner `.rmd-table-scroll` scrolls (`P-12`).
  - Geometry: `position: absolute; top: 0; bottom: 0; width: 12px; pointer-events: none; z-index: 4; opacity: 0; transition: opacity 120ms ease;`
  - Left shadow (`::before`): visible (`opacity: 1`) ONLY when `.rmd-table-host.rmd-has-overflow-left` (`scrollLeft > 2px`); in `.rmd-scroll-2d.rmd-has-sticky-col`, shift `left: var(--rmd-sticky-col-w)` so the shadow emanates cleanly from the right edge of the frozen first column!
  - Right shadow (`::after`): visible (`opacity: 1`) ONLY when `.rmd-table-host.rmd-has-overflow-right` (`scrollLeft + clientWidth < scrollWidth - 2px`), anchored at `right: 0`.
  - **E-Ink & Print**: `display: none !important;` (zero translucent gradients on e-paper or PDF!).
- **Subtle Row Hover & Long-Table Zebra Rhythm**:
  - Desktop fine-pointer hover (`@media (hover: hover) and (pointer: fine)`): `tbody tr:hover > td { background-color: var(--rmd-table-row-hover-bg); }` (and sticky col cell blends cleanly via solid computed tint or border indicator).
  - Subtle alternating row tint (tables with `>= 6` body rows stamped `.rmd-table-striped`): `tbody tr:nth-child(even) > td { background-color: var(--rmd-table-row-alt-bg); }` (overridden to `#ffffff` in `body.rmd-eink-mode`).

### 5.3 Component C — Reading View Zero-Footprint Micro-Interactions (`T6`)

1. **Click-to-Sort Table Headers (Pure In-Memory, Reading View Only)**:
   - Active on non-spanned, non-Dataview tables when `enableReadingViewSort: true`.
   - `thead th.rmd-sortable`: `cursor: pointer; user-select: none;` with keyboard support (`tabindex="0"`, `Enter`/`Space` cycles `none -> asc -> desc -> none`, `aria-sort` updated synchronously).
   - Sort chevron indicator (`.rmd-sort-icon`): inline `<span>` appended with `margin-left: 4px; font-size: 0.78em; color: var(--rmd-accent);` — invisible (`display: none`) when `direction === "none"` so unsorted headers have **0px width bloat**; renders crisp `↑` (`asc`) or `↓` (`desc`) when active!
2. **Top-Right Hover Floating Micro-Action Pill (`.rmd-hover-actions`)**:
   - **Zero-Footprint at Rest**: `opacity: 0; pointer-events: none; visibility: hidden;` until `.rmd-table-host:hover` or `.rmd-table-host:focus-within` sets `opacity: 1; pointer-events: auto; visibility: visible;` (`transition: opacity 120ms ease`; `0ms` in E-Ink / `prefers-reduced-motion`).
   - **Collision-Free Anchor Geometry (`P-12`)**:
     - Anchored to the non-scrolling `.rmd-table-host` at **`top: -21px; right: 6px; z-index: 5;`** (coarse pointer `top: -28px; height: 36px;`) — straddling the upper border edge of the table with `5px` host overlap (zero `:hover` dead gap) and `5px` clearance above top-right `<th>` header glyphs so it **NEVER overlaps or obscures header text** even on compact columns (`L-021`)!
     - On `.rmd-scroll-none` when the user scrolls down past the table's top edge, the pill naturally scrolls with the table's top edge rather than floating over unrelated rows.
   - **Internal Layout & Hit Targets**:
     - Container: `display: inline-flex; align-items: center; height: 26px; padding: 2px; border-radius: 6px; background: var(--rmd-pill-bg); border: 1px solid var(--rmd-pill-border); box-shadow: var(--rmd-pill-shadow);`
     - Contains **EXACTLY TWO** quiet micro-buttons separated by a `1px` vertical divider (`height: 14px; background: var(--rmd-border-color)`):
       1. **`⤢` Fullscreen Expand** (`min-width: 28px; height: 22px; padding: 0 6px; font-size: 13px;`, `aria-label="全屏检视表格"`, `title="全屏检视 (Esc 关闭)"`) — hidden if `enableTableFullscreenModal === false`.
       2. **`TSV` Copy Clean TSV** (`min-width: 36px; height: 22px; padding: 0 7px; font-family: var(--rmd-font-mono); font-size: 11px; font-weight: 600;`, `aria-label="复制为 TSV"`, `title="复制为制表符分隔文本 (TSV)"`) — switches transiently to `✓ 已复制` (`--rmd-accent`) for `1500ms` upon click.
     - Touch / E-Ink ergonomics: Under `@media (pointer: coarse)` or `body.rmd-eink-mode`, minimum button touch target height expands to `32px` (or `44px` inside modal header), border becomes solid `2px solid #000000`, `border-radius: 4px`, `box-shadow: none`.

### 5.4 Component D — `94vw × 90vh` Fullscreen Table Inspection Modal (`T6`) & Mermaid Zoom Modal (`M1`)

- **Obsidian Native Modal Shell**: Subclasses `obsidian.Modal`, applying `.rmd-fullscreen-modal` to `this.modalEl` (inherits Obsidian `--layer-modal: 50`, backdrop click-to-close, native `Esc` dismissal, and focus restoration automatically).
- **Modal Dimensions, Spacing & 4K Anti-Overstretch Contract (`D-007` + Gate 0 Seam Lock #1)**:
  - **Outer-`min(94vw, ...)` Width Formula (Prevents `clamp()` Narrow-Viewport Overflow)**: On `2560px–3840px` 4K displays, raw `94vw` exceeds `2400px–3600px` and would stretch 5–7 column tables into barren chasms, whereas CSS `clamp(960px, val, 94vw)` resolves to `max(960px, ...)` = `960px` and overflows `390px` mobile / `768px` Boox Portrait! Therefore, `FullscreenTableModal` writes `--rmd-modal-target-w: ${totalIdealPx + 64}px` onto `this.modalEl` and applies:
    - **`width: min(94vw, max(720px, var(--rmd-modal-target-w, 94vw))); max-width: 94vw; height: 90vh; max-height: 90vh; padding: 0; margin: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: 10px;`** (E-Ink: `border: 3px solid #000000; border-radius: 4px; box-shadow: none;`).
    - Result: On `390px` mobile and `768px` Boox Portrait, outer `min(94vw, ...)` strictly guarantees `width <= 94vw` (zero viewport overflow!); on a `3840px` 4K display, a 6-column table (`W_ideal = 1320px`) opens in a crisp centered `~1384px × 90vh` reading sheet (zero empty chasms!), while a massive 14-column matrix (`W_ideal = 2900px`) smoothly expands up to the full `94vw × 90vh` ceiling!
  - Hide Obsidian's redundant default `.modal-close-button` inside `.rmd-fullscreen-modal` (avoid duplicate close buttons — **UX Principle 1: Single Source of Truth!**) and place the single authoritative `×` close button inside our clean `44px` header bar.
- **Minimal Single-Row Header Bar (`.rmd-modal-header`)**:
  - `height: 44px; flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 16px; background: var(--rmd-bg-secondary); border-bottom: 1px solid var(--rmd-border-color);` (E-Ink: `height: 52px; border-bottom: 2px solid #000000; background: #ffffff;`).
  - **Left**: Single concise heading / table context title (`14px` weight `600`, `text-overflow: ellipsis; white-space: nowrap; overflow: hidden;`) — **ZERO** `"X 行 × Y 列"` stat counter badge!
  - **Right**: Exactly TWO clean controls (`gap: 8px`):
    1. `[ 复制 TSV ]` secondary ghost button (`height: 28px; padding: 0 10px; font-size: 12px; border-radius: 6px; border: 1px solid var(--rmd-border-color);`).
    2. `[ × ]` close button (`min-width: 28px; height: 28px;`, paired with subtle `Esc` hint text on desktop `>= 768px`, `aria-label="关闭全屏检视"`).
- **2D Frozen Matrix Viewport (`.rmd-modal-body`)**:
  - `flex: 1 1 auto; min-height: 0; overflow: auto; padding: 0; background: var(--rmd-table-bg);`
  - Cloned table retains full CJK 4-tier sizing, numeric alignment, and active sort state (also sortable inside modal!), with `thead th` frozen at `top: 0` (`z-index: 2`), compact first column (`<= 220px`) frozen at `left: 0` (`z-index: 1`), and corner `thead th:first-child` at `z-index: 3` with solid opaque `--rmd-table-corner-bg` + soft right scroll shadow.
- **Mermaid / SVG Zoom Inspection Modal (`M1`, `.rmd-mermaid-modal`)**:
  - Same `94vw × 90vh` minimal shell (`44px` header with diagram title + `[ − ] [ 100% ] [ + ] [ 1:1 ] [ 适应窗口 ] [ × ]` controls); body supports cursor-centered multiplicative wheel zoom (`15%–600%`, `[0.15, 6.0]`), pointer drag-pan, keyboard shortcuts (`+`/`=`, `-`/`_`, `1`, `0`, Arrow pan), and explicit `px` SVG dimensions preserving `<foreignObject>` HTML labels and internal `<style>`; E-Ink enforces crisp `#FFFFFF` canvas + `3px solid #000000` modal frame + zero smooth-zoom animation.

### 5.5 Component E — Bilingual/Chinese Settings Tab Panel (`src/settings.ts`)

Strictly separates **本机屏幕专属档案 (`localStorage`, NEVER synced)** from **跨设备全库共享设置 (`data.json`, Syncthing synced)**, aligned 1:1 with Screen 01 (`9ce50228cf82428d8d76a4956a251578`) and `src/types.ts`.

#### Top Header & Live Status Pill (Single Compact Row)
- Title: **`Readable MD — 智能表格与阅读增强`**
- Right-aligned live status capsule (`.rmd-settings-status-pill`): dynamically displays current active device state in plain Chinese, e.g. `当前设备：桌面显示 · 墨水屏关闭` or `当前设备：墨水屏高对比已激活（仅本机）` — zero raw technical diagnostics.

#### Section 1: **本机屏幕专属档案** — Scope Pill: `仅本机生效 · 不同步` (`--rmd-scope-local-*`)
- Visual framing: `border-left: 3px solid var(--rmd-accent); padding: 12px 16px; margin: 12px 0 24px; background: var(--rmd-bg-secondary); border-radius: 0 6px 6px 0;` (E-Ink: `border: 2px solid #000000; border-left: 5px solid #c96a00; background: #ffffff; border-radius: 0;`).
- Helper note (`12.5px`, `--rmd-text-muted`): `以下选项仅保存在当前设备的本地缓存中，不会写入 Vault 或通过 Syncthing 同步，可放心单独为墨水屏或平板调节显示参数。`

| Device Profile Key (`DeviceProfile`) | Chinese Setting Label (Human-First) | Control Type & Options | Description Copy |
| :--- | :--- | :--- | :--- |
| `einkHighContrastMode` | **墨水屏高对比精读模式** | Dropdown: `自动检测` / `强制开启` / `关闭` | 启用纯黑 `1.5px` 实线表格网格、浅蓝表头与零动画，专为 Boox 彩墨/墨水屏优化 |
| `deviceBreakoutOverride` | **本机宽表破栏覆盖** | Dropdown: `继承全库设置` / `本机强制关闭` / `本机强制开启` | 单独覆盖当前设备的宽表横向展开策略，不影响其他同步设备 |
| `deviceMaxBreakoutWidthPx` | **本机最大展开宽度 (px)** | Numeric Input (`empty` = `null` 继承全库, `0` = 无上限, `960–3200`; `placeholder: 继承全库`) | 留空则继承全库上限，输入 `0` 表示无上限铺满当前窗格；在 **4K 大屏**上可单独解锁 `1920` / `2400` / `0`，在平板上可单独收紧，不影响其他同步设备 |

#### Section 2: **跨设备全库共享设置** — Scope Pill: `随 Vault 同步 · data.json` (`--rmd-scope-sync-*`)
Clean unboxed Obsidian native `Setting` rows separated by `1px solid var(--rmd-border-color)` hairlines, organized under **4 concise sub-headings** (`22` synced keys + `version`):

| Sub-Group | Synced Setting Key (`ReadableMdSettings`) | Chinese Setting Label | Control Type & Bounds | Default |
| :--- | :--- | :--- | :--- | :---: |
| **一、智能表格排版** | `enableSmartTableSizing` | CJK 智能列宽分配 | Toggle | `true` |
| | `enableWideTableBreakout` | 宽表自动对称破栏 | Toggle | `true` |
| | `maxBreakoutWidthPx` | 最大对称展开宽度 | Slider (`960`–`3200`, step `80`) **paired with companion `无上限` (`0`) Toggle/Button** (Gate 0 Seam Lock #4: HTML range input cannot emit `0`) + tabular-nums readout (`1440 px` / `无上限`) | `1440` |
| | `paneEdgeGutterPx` | 窗格两侧呼吸边距 | Slider (`12`–`64`, step `4`) + tabular-nums readout (`28 px`) | `28` |
| | `enableNumericAutoAlign` | 数值列自动右对齐与等宽数字 | Toggle | `true` |
| | `stickyHeaderMode` | 长表表头冻结策略 | Dropdown: `关闭` / `智能吸顶与二维冻结` / `始终吸顶` | `"smart"` |
| | `tallMatrixRowThreshold` | 超宽长表二维冻结行数阈值 | Slider (`10`–`40`, step `2`) + tabular-nums readout (`18 行`) | `18` |
| | `stickyFirstColumnOnOverflow` | 超宽长表同步冻结首列 | Toggle | `true` |
| | `enableOverflowShadows` | 横向溢出渐隐阴影提示 | Toggle | `true` |
| | `includeDataviewTables` | 纳管 Dataview 查询表格 | Toggle (description notes T6 sort remains disabled for Dataview) | `false` |
| | `enableManualColumnResize` | 表头拖拽手动微调列宽 | Toggle (hover boundary seam between header cells to resize adjacent pair with zero coupling; double-click to reset) | `true` |
| **二、阅读态按需微交互** | `enableReadingViewSort` | 点击表头临时排序（只读） | Toggle | `true` |
| | `enableTableFullscreenModal` | 悬浮全屏精读与复制 TSV | Toggle | `true` |
| **三、全局长文阅读增强** | `enableWideMermaidBreakout` | 宽幅 Mermaid / SVG 图表破栏与点击放大 | Toggle | `true` |
| | `enableWideCodeBreakout` | 宽代码块同源破栏（可选） | Toggle | `false` |
| | `enableCjkAutospaceAndWrap` | 中西文混排微距与防孤字折行 | Toggle | `true` |
| | `enableHeadingRhythm` | 章节“上松下紧”间距秩序 | Toggle | `true` |
| | `compactPropertiesThreshold` | 多属性笔记首屏自动收拢阈值 | Slider (`0` = 关闭, `3`–`12` 项) + readout | `0` |
| | `enableThinScrollbars` | 极细主题融合滚动条 | Toggle | `true` |
| **四、AI 审阅批注（零修改原文）** | `enableAnnotationSuite` | 启用 AI 审阅批注套件 | Toggle | `true` |
| | `annotationStorageMode` | 批注文件存储位置 | Dropdown: `同目录优先（镜像库自动转存插件目录）` (`"sidecar-first"`) / `始终存于插件目录` (`"plugin-dir"`) | `"sidecar-first"` |
| | `showAnnotationIndicator` | 阅读视图右上角显示批注入口胶囊 | Toggle | `true` |

#### Settings Tab Responsive Stacking Rules
- **`>= 768px` (Desktop & Landscape Tablet)**: Standard horizontal Obsidian `.setting-item` flex row (`justify-content: space-between; align-items: center; gap: 16px; padding: 13px 0;`), left text column `min-width: 0; flex: 1 1 auto;`, right control column `flex: 0 0 auto;`.
- **`< 640px` (Mobile & Narrow Split Settings)**: Section header wraps scope pill cleanly to line 2 (`flex-wrap: wrap; gap: 6px;`); `.setting-item` with sliders/dropdowns stacks control below description cleanly with full touch width (`min-height: 40px`, E-Ink `>= 44px`), **zero horizontal overflow**.

### 5.6 Component F — Global Prose Readability Suite (`M1`–`M6`)

- **M1 · Wide Mermaid / SVG & Optional Code Breakout (`QC-17`)**: Top-level real Obsidian Mermaid blocks (`div.el-pre > div.mermaid`, async `pre.language-mermaid -> div.mermaid`, CM6 `.cm-embed-block.cm-lang-mermaid`, and legacy `.block-language-mermaid`; plus optional top-level `pre` when `enableWideCodeBreakout: true`) reuse `BreakoutLayoutEngine` (`W_ideal = svgNaturalWidth`). Both Reading View (`top: -21px; right: 6px; z-index: 5`) and CM6 Live Preview (`top: 6px; right: 42px`, clearing `.edit-block-button` with `stopPropagation()` so CM6 never enters raw edit mode) mount a table-parity `[ ⤢ ]` hover pill (`.rmd-hover-actions.rmd-mermaid-actions`, hidden at rest / in `.print` / in E-Ink where SVG tap-to-zoom remains active), including on nested `.callout .mermaid` blocks (`breakoutEnabled: false`). In Reading View, hovering an SVG also shows `cursor: zoom-in` and clicking opens `.rmd-mermaid-modal`.
- **M2 · CJK Autospace & Anti-Orphan Wrapping (`body.rmd-cjk-autospace`)**:
  - `@supports (text-autospace: normal)` -> `text-autospace: normal;` on `.markdown-preview-view p, .markdown-preview-view li, .markdown-preview-view td, .cm-content .cm-line`.
  - `@supports (text-wrap: pretty)` -> `text-wrap: pretty;` on reading-view paragraphs & list items.
  - `@supports (text-wrap: balance)` -> `text-wrap: balance;` on `h1, h2, h3`.
- **M3 · Heading Proximity Rhythm (`body.rmd-heading-rhythm`)**:
  - Reading View `h1`–`h4`: `margin-top: 1.7em; margin-bottom: 0.55em; line-height: 1.32; scroll-margin-top: 24px;` (first heading resets `margin-top: 0`).
  - `h1` (`padding-bottom: 0.25em`) and `h2` (`padding-bottom: 0.18em`): `border-bottom: 1px solid var(--rmd-border-color);` (E-Ink: `h1` `2.5px solid #000000`, `h2` `1.5px solid #000000`).
- **M4 · E-Ink High-Contrast Profile (`body.rmd-eink-mode`)**:
  - Universal motion/effect kill inside Obsidian workspace: `transition: none !important; animation: none !important; box-shadow: none !important; text-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; filter: none !important; scroll-behavior: auto !important;`.
  - Applies exact §3.1–§3.4 surface, ink, table, code, callout, link (`#0D5BD9` underlined), and Mermaid SVG concrete hex overrides.
- **M5 · Multi-Property Progressive Collapse (`.metadata-container`)**:
  - When `compactPropertiesThreshold > 0` and `.metadata-property` count exceeds threshold on Reading View mount, triggers Obsidian's native collapse state (`.metadata-container.is-collapsed` / `.metadata-properties-heading.is-collapsed` + `aria-expanded="false"`) once per note load while leaving Obsidian's native toggle click handler 100% functional (zero `.md` mutation, zero custom wrapper chrome!).
- **M6 · Theme-Matched Thin Scrollbars (`body.rmd-thin-scrollbars`)**:
  - Scoped strictly to `.rmd-table-scroll`, `.rmd-modal-body`, `.markdown-preview-view pre`, and `.cm-scroller pre`:
    - Modern (`Chrome 121+`, incl. active Obsidian `v1.16.x` desktop): `@supports (scrollbar-width: thin) { scrollbar-width: thin; scrollbar-color: var(--rmd-scrollbar-thumb) var(--rmd-scrollbar-track); }`
    - Legacy Fallback (`Chrome 85–120`, incl. Onyx Boox Nova3 Color Android 10 WebView & Obsidian `1.5.x`): `@supports not (scrollbar-color: auto)` -> `6px × 6px` `::-webkit-scrollbar`, transparent track, `border-radius: 999px` thumb with `1px solid transparent; background-clip: padding-box;` (exact `notesync` `app.css` pattern).

### 5.7 Component G — `T7` Header Seam Holder & Zero-Coupling Adjacent Column Splitter

- **Zero-Noise At-Rest Discipline (`Redline R4`)**:
  - **100% invisible at rest (`opacity: 0`)** with empty `textContent === ""` and `aria-hidden="true"` so `extractCellVisibleText()`, TSV copy, sort keys, and browser clipboard selection remain 100% clean.
  - Mounted ONLY on interior column boundaries `i ∈ [0, N-2]` (`colCount >= 2`, non-spanned, headered tables; skipped under `.print` and `.bases-view`).
- **Hit-Zone & Visual Capsule Geometry**:
  - **Hit zone**: `12px` wide (`left: -6px` on `th[i+1]`, or `right: -6px` on `th[0].rmd-sticky-col`; expands to `20px` / `-10px` under `@media (pointer: coarse)`), `cursor: col-resize`, `touch-action: none`, `user-select: none`.
  - **Visual seam indicator on `:hover` / `.is-dragging`**: `1px` vertical guide line (`::before`, centered `left: 50%; margin-left: -0.5px`, widening to `2px` / `margin-left: -1px` while `.is-dragging`) in `--rmd-resizer-line` + centered **`4px × 18px` rounded grip capsule** (`.rmd-col-resizer-grip`, `border-radius: 999px`) in `--rmd-resizer-grip`.
  - **Global drag lock**: While dragging, stamp `body.rmd-is-col-resizing { cursor: col-resize !important; user-select: none !important; }` and `th.rmd-col-resizing-th { z-index: 6 !important; }`; always clear in `pointerup`/`pointercancel`/`blur`.
- **Zero-Coupling Physics & Safe Narrowed-Column Wrapping**:
  - On first drag, lock `table.rmd-manual-resized` to `table-layout: fixed !important; box-sizing: border-box !important;` with locked `width = minWidth = W_table_outer` and explicit pixel widths on every column (`min-width: 0px`), conserving $W_i' + W_{i+1}' = W_i^{(0)} + W_{i+1}^{(0)}$ with per-column floor $\min(48,\ W_c^{(0)})$ so narrow columns never jump on click and all $k \notin \{i, i+1\}$ move **`0.00 px`**.
  - On `.rmd-manual-resized`, unlock safe multi-line wrapping on all `th`/`td` (`white-space: normal !important; overflow-wrap: anywhere; word-break: normal;`) while preserving `.rmd-col-numeric` right alignment & `tabular-nums`, preventing text clipping or adjacent-column bleed when compact/numeric columns are narrowed.
  - Dragging seam `0` on `.rmd-has-sticky-col` updates `--rmd-sticky-col-w: ${Math.round(W_0')}px` live on `.rmd-table-host` so the T5 left fade shadow tracks the frozen boundary seamlessly.
  - **T6 Sort Coexistence & Double-Click Reset**: `pointerdown`/`click`/`dblclick` call `e.stopPropagation(); e.preventDefault();` AND a `250ms` post-drag suppression window prevents synthesized header `click` events from triggering `T6` sort. Double-clicking any seam handle removes `.rmd-manual-resized` and restores `SmartTableSizer` (`P85`) widths.
- **CM6 Live Preview External Overlay Geometry (Redline R3 Safe)**:
  - `.rmd-lp-table-host { position: relative; }` hosts a lazily mounted `.rmd-lp-resizer-layer` (`position: absolute; top: 0; left: 0; width: 0; height: 0; overflow: visible; pointer-events: none; z-index: 6;`) outside `.table-wrapper > table.table-editor`.
  - Each `.rmd-lp-col-resizer` (`pointer-events: auto; width: 12px;`) is positioned at `left = th[i].right - widgetRect.left - 6`, `top = th[i].top - widgetRect.top + 8px` (clearing Obsidian's top `.table-col-drag-handle`), `height = max(16, th[i].height - 8px)`, and hidden whenever clipped outside `.table-wrapper` horizontal bounds or when `.rmd-lp-table-host:focus-within` / `.rmd-lp-editing` is active.
- **E-Ink & Print Rules**:
  - **E-Ink (`body.rmd-eink-mode`)**: Functional for stylus/mouse drag with `transition: none !important`, `2px` solid `#000000` seam guide line, and `#0D5BD9` `4px × 20px` capsule (`border: 1px solid #000000; border-radius: 2px; box-shadow: none !important`).
  - **Print (`@media print` & `.print`)**: Hide `.rmd-col-resizer` and `.rmd-lp-resizer-layer` (`display: none !important`) AND reset `table.rmd-manual-resized` back to `width: 100% !important; min-width: 0 !important; max-width: 100% !important; table-layout: auto !important;` so PDF exports never clip off-page.

### 5.8 Component H — AI-Friendly Single-User Review Annotation Suite (`A1`–`A4`, `D-010`–`D-012`)

1. **Zero-Interference Pure Reading State & Discreet Leaf Micro-Pill (`.rmd-ann-pill`)**:
   - **Default State (`reviewAnnotationMode === false`)**: Selecting any text in Reading View pops **ZERO** bubble (`Ctrl+C` copy is 100% undisturbed). Inline markers remain invisible while both Review Mode and the Drawer are closed, keeping the reading canvas completely pure.
   - **Micro-Pill Geometry**: Mounted as a direct child of `.markdown-reading-view` at `position: absolute; top: 8px; right: 14px; z-index: 7;` (hidden when `!enableAnnotationSuite || !showAnnotationIndicator`, on `*.annotations.md`, or when the desktop drawer header is already open).
   - **Visual Restraint**: Height `26px`, `padding: 0 9px`, `border-radius: 999px`, `font-size: 12px`, `background: var(--rmd-pill-bg)`, `border: 1px solid var(--rmd-pill-border)`, subtle resting `opacity: 0.72` (rising to `1` on `:hover` or when Review Mode is active / `N > 0` annotations exist). Label reads `✎ 批注` when `N === 0`, `✎ 批注 (N)` when `N > 0`, and highlights with `--rmd-accent` border + `✎ 审阅中 (N)` when active.
2. **Reading View 6-Intent AI Selection Bubble (`.rmd-ann-bubble`) & Compact Composer Popover (`.rmd-ann-popover`)**:
   - **Trigger**: Active ONLY when `reviewAnnotationMode === true` inside `.markdown-reading-view` (NEVER inside CM6 Live Preview `.markdown-source-view`!). Triggered on non-empty text selection (`mouseup` / `keyup` / `selectionchange` debounce) across paragraphs, headings, lists, blockquotes, callouts, code blocks, and table cells (`th`/`td`), OR on clicking a `.block-language-mermaid svg` (or `<g class="node">` inside it).
   - **Selection Preservation**: Every button inside `.rmd-ann-bubble` handles `mousedown` with `e.preventDefault()` so the browser's highlighted text selection stays visually intact until the user picks an intent.
   - **Geometry & Clamp**: Anchored inside `.markdown-reading-view` at `position: absolute; z-index: 9;`, positioned `8px` above the selection bounding rect (flipping `8px` below if top clearance `< 44px`), clamped horizontally to `[8px, hostWidth - bubbleWidth - 8px]`. Single compact horizontal pill bar (`padding: 4px; gap: 4px; border-radius: 8px; background: var(--rmd-bg-primary); border: 1px solid var(--rmd-border-color); box-shadow: var(--rmd-ann-bubble-shadow);`) holding 6 color-coded intent buttons (`修改` / `补充` / `删除` / `细化` / `重构` / `提问`). When triggered on a Mermaid diagram/node, appends a `1px` vertical divider + secondary **`⤢ 放大`** button so `M1` `DiagramZoomModal` stays 1-click accessible!
   - **Compact Input Popover (`.rmd-ann-popover`)**: Clicking any intent replaces the bubble in-place (`width: min(340px, calc(100% - 16px))`, `z-index: 9`) with:
     - Top row: 6 compact intent-switcher chips + `×` close button.
     - Anchor preview strip (`11.5px`, `--rmd-text-muted`, `border-left: 2px solid <intent-color>`): shows `L<start>-L<end>` + truncated anchor/quote preview (`max 2 lines`, `overflow: hidden`).
     - `<textarea>` (`rows="3"`, `min-height: 72px`, placeholder `输入给 AI 的具体修改指令（Ctrl/Cmd+Enter 保存）...`).
     - Bottom action bar: subtle hint `Ctrl+Enter 保存` + `[ 取消 ]` + primary `[ 保存批注 ]`.
3. **Zero-Pollution Inline Visual Markers**:
   - Visible whenever `.markdown-reading-view` has `.rmd-review-mode-active` OR `.rmd-ann-drawer-open`.
   - **Prose / List / Heading / Code Quote**: `<mark class="rmd-ann-mark rmd-ann-intent-<intent>" data-rmd-ann-idx="N">` with soft intent background fill + `2px` bottom border in intent color; clicking opens/focuses the matching card in the drawer. Falls back cleanly to `.rmd-ann-block-marked` (`border-left: 3px solid <intent-color>; padding-left: 8px;`) when a multi-element range cannot be safely wrapped.
   - **Table Cell (`th`/`td`)**: Class-only marker `.rmd-ann-cell-marked.rmd-ann-intent-<intent>` with subtle inset outline + `::after` corner indicator dot (`pointer-events: none;`) — **0 text characters injected** into `th`/`td`, preserving `extractCellVisibleText()`, `T6` sort, TSV copy, and `T7` column resize 100%!
   - **Mermaid Diagram / Node**: `.rmd-ann-mermaid-marked` (`outline: 2px solid <intent-color>; outline-offset: 2px;`) and optional `<g class="node rmd-ann-mermaid-node-marked">` stroke highlight.
   - **Pulse Highlight (`.rmd-ann-pulse`)**: Triggered for `1200ms` on card-click scroll jump (`outline: 2px solid var(--rmd-accent); outline-offset: 2px;` in Light/Dark; `3px solid #0d5bd9` instant non-animated highlight in E-Ink).
4. **Collapsible In-Leaf Right Drawer (`.rmd-ann-drawer`) & Breakout Coexistence**:
   - **Desktop Flex Mode (Leaf Width `>= 900px`)**: `.markdown-reading-view.rmd-ann-drawer-open` uses `display: flex; flex-direction: row; height: 100%; overflow: hidden;`, with `.markdown-preview-view { flex: 1 1 0; min-width: 0; overflow-y: auto; }` and `.rmd-ann-drawer { width: 320px; flex: 0 0 320px; border-left: 1px solid var(--rmd-border-color); background: var(--rmd-ann-drawer-bg); display: flex; flex-direction: column; overflow: hidden; }`. Opening/closing shrinks/expands `.markdown-preview-view`, triggering `BreakoutLayoutManager`'s `ResizeObserver` (+ explicit `refreshLeaf()`) so wide tables and Mermaid diagrams stay 100% symmetrically centered with **0px horizontal page overflow**.
   - **Narrow / Split / Mobile Overlay Mode (Leaf Width `< 900px`)**: `.rmd-ann-drawer.rmd-ann-drawer--overlay` switches to `position: absolute; top: 0; right: 0; bottom: 0; width: min(320px, 92%); z-index: 8; box-shadow: -4px 0 18px rgba(0, 0, 0, 0.16);` so narrow panes and `390px` mobile screens remain readable without crushing the prose column.
   - **Drawer Anatomy** (clean hairline chrome, zero bloat):
     - **Header**: Title `AI 批注 (N)` + **Storage Route Badge** (`.rmd-ann-storage-badge`: `同目录 .annotations.md` styled with `--rmd-scope-sync-*` vs `插件目录·镜像保护` styled with `--rmd-scope-local-*`) + collapse `×` button.
     - **Action Row**: Primary **`[ 复制 AI 指令 ]`** button (`flex: 1`, copies `buildAiRevisionPrompt()`, flashes `✓ 已复制` for `1500ms`) + secondary danger **`[ 清空 ]`** button (two-step inline confirmation `确认清空?` -> clears all items & deletes file).
     - **Intent Filter Bar**: Compact wrapping row of 7 filter chips (`全部` + 6 intents with live counts).
     - **Scrollable Card List (`.rmd-ann-drawer-list`)**: Ordered top-to-bottom by `lineStart`; each `.rmd-ann-card` (`background: var(--rmd-ann-card-bg); border: 1px solid var(--rmd-border-color); border-radius: 6px; padding: 10px 11px;`) displays `#N` + intent badge + compact location (`L42-L45` + breadcrumb/table/Mermaid summary) + `[ 编辑 ]` / `[ 删除 ]` icon buttons + left-bordered quote excerpt + comment text. Clicking a card scrolls the target into view and pulses it; clicking `[ 编辑 ]` opens inline intent picker + textarea right inside the card.
5. **Live Preview `QuickAnnotationModal` (`.modal.rmd-quick-ann-modal`)**:
   - Inherits Obsidian `--layer-modal: 50`, sized cleanly with outer `min()`: `width: min(92vw, 560px); max-width: 92vw; padding: 0; overflow: hidden;` (hides duplicate `.modal-close-button`, single authoritative `×` in `44px` header).
   - Displays pre-populated `L<from>-L<to>` + `§` heading breadcrumb (+ optional table anchor) + read-only quote box + 6-intent pill selector + `<textarea>` + `[ 取消 ]` / `[ 保存批注 ]` + storage badge footer.
6. **E-Ink (`body.rmd-eink-mode`) & Print (`@media print` & `.print`) Enforcement**:
   - **E-Ink**: Pure `#FFFFFF` canvas for pill/bubble/popover/drawer/cards/modal; `#000000` ink everywhere; `2px solid #000000` drawer/bubble/card borders (`3px` modal); ALL 6 intent buttons, filter chips, badges, and inline marks use §3.5 `L-049` pastel fill + `#000000` bold ink + `2px solid` saturated border; `box-shadow: none !important; transition: none !important; animation: none !important;`; touch heights `>= 32px`.
   - **Print / PDF**: `.rmd-ann-pill`, `.rmd-ann-drawer`, `.rmd-ann-bubble`, `.rmd-ann-popover` are strictly `display: none !important;`; `.rmd-ann-mark`, `.rmd-ann-cell-marked`, `.rmd-ann-mermaid-marked`, `.rmd-ann-block-marked` reset backgrounds/outlines to `transparent` / `none` so PDFs stay publication-pure.

---

## 6. Dense Layout Visual Inspection Checklist (MISSION II Playwright Gate)

In MISSION II, `qa-visual` MUST run the local Obsidian DOM Playwright visual verification suite across **all 9 viewport/theme profiles** (including **4K Desktop Single-Pane & Split-Pane** per `D-007`) AND capture + visually inspect **17 zoomed dense-region crops (`QC-01` – `QC-17`)**. Any visual defect (overlap, clipping, text collision, missing border, unexpected overflow, contrast failure, 4K modal overstretch, subpixel border blur, non-adjacent column coupling during `T7` drag, or pure-reading selection popup interference in `A3`) is a **hard release blocker**.

### 6.1 Required Playwright Viewport & Theme Matrix

| Profile ID | Viewport | Theme / Media Mode | Purpose |
| :--- | :---: | :--- | :--- |
| `VP-4K-SINGLE` | `2560 × 1440` (`@1.5x` DPR) & `3840 × 2160` (`@1x`) | `.theme-light` & `.theme-dark` (`700px` readable line width) | **Primary 4K Desktop (`D-007`)**: default `1440px` cap vs `2400px`/uncapped local override, integer-pixel symmetry, 4K Fullscreen Modal anti-overstretch |
| `VP-4K-SPLIT` | `2560 × 1440` (dual `1280px` split panes) | `.theme-dark` + CM6 Live Preview | **4K Dual Split-Pane (`D-007`)**: symmetrical breakout contained strictly inside each split pane with zero divider bleed |
| `VP-DESKTOP-LIGHT` | `1440 × 900` | `.theme-light` (`700px` readable line width) | Standard laptop Reading View, symmetrical breakout, hover pill, Settings Tab |
| `VP-DESKTOP-DARK` | `1440 × 900` | `.theme-dark` (`700px` readable line width) | Dark surfaces, `94vw × 90vh` Fullscreen Modal, thin scrollbars, contrast |
| `VP-SPLIT-GUTTER` | `960 × 800` | `.theme-light` + CM6 Live Preview `.cm-gutters` visible (`56px`) | Split-pane tight breakout, gutter clearance, CM6 `+` / drag handle lockstep |
| `VP-EINK-LANDSCAPE` | `1024 × 768` | `body.rmd-eink-mode` | Boox Nova3 Color landscape high-contrast grid, `#D6E8FF` header, zero shadows |
| `VP-EINK-PORTRAIT` | `768 × 1024` | `body.rmd-eink-mode` | Boox Nova3 Color portrait reading rhythm & Settings Tab responsive check |
| `VP-MOBILE` | `390 × 844` | `.theme-light` | 1-col `<= 360px` cap, zero page-level horizontal overflow, Settings stacking |
| `VP-PRINT` | `794 × 1123` (A4) | `emulateMedia({ media: "print" })` + `.print` | PDF export width lock (`100%`), zero margin clipping, static table headers |

### 6.2 Mandatory 17-Point Dense-Zone Zoom-Crop Audit (`QC-01` – `QC-17`)

| Check ID | Dense Target Region (Zoom Crop) | Test Scenario & Scroll State | Quantitative & Visual Pass Criteria |
| :-: | :--- | :--- | :--- |
| **`QC-01`** | **Sticky Top-Left Corner Intersection Cell** | `.rmd-scroll-2d` (24-row × 9-col matrix) scrolled to `scrollTop = 240, scrollLeft = 180` in Light, Dark, and E-Ink | Top-left `thead th:first-child` sits cleanly on top (`z-index: 3`) with 100% opaque fill, **zero bleed-through** from scrolled column headers or scrolled row cells behind it, and **unbroken bottom & right borders** (`border-collapse: separate`) in all 3 modes including E-Ink! |
| **`QC-02`** | **CM6 Live Preview Gutter + `+` Handles + Drag Bars** | `VP-SPLIT-GUTTER` with `.cm-gutters` active (`56px`), wide 6-col `.cm-table-widget` broken out + active typing inside cell `(2, 3)` | Table left edge clears `R_gutters + 16px` (zero overlap with line numbers); `.table-col-btn`, `.table-row-btn`, and drag handles align cleanly with broken-out edges; zero `<colgroup>` or extra wrapper nodes; typing 40 chars inside focused cell produces **0px column-width jitter** while `:focus-within` is true, and smoothly recalculates after `focusout`. |
| **`QC-03`** | **Long Unbroken Code Inside Narrow/Medium Column** | Table containing `` `obsidian_readable_md_breakout_layout_engine_config_v1` `` (`53` chars) next to 2–4 char Chinese status/stage columns | Inline `<code>` wraps cleanly inside its `>= 168px` column (`overflow-wrap: anywhere`) without exceeding cell bounds or squeezing adjacent Chinese short columns into 1-char vertical stacking. |
| **`QC-04`** | **CJK Anti-Outlier (`P85`) Proportions** | 25-row table where column 3 has 24 short rows (`6` CJK chars) and 1 extreme `140`-char outlier row | `P85` ignores the single outlier; column 1–2 short Chinese headers & cells remain single-line (`white-space: nowrap` / `keep-all`), zero 1-character vertical Chinese columns. |
| **`QC-05`** | **Dual-Modal Collinearity & Narrow-Table Restraint** | `VP-DESKTOP-LIGHT` showing 7-col wide table followed by 3-col narrow table | Wide table satisfies `|center(table) - center(prose)| <= 1px`; narrow 3-col table stays locked at exact `W_prose` (`width === proseWidth`, `marginLeft === 0`); page root satisfies `scrollWidth <= clientWidth` (`0px` page overflow). |
| **`QC-06`** | **T5 Horizontal Overflow Fade Shadows** | `.rmd-scroll-x` and `.rmd-scroll-2d` at `scrollLeft = 0`, mid-scroll, and max-scroll in Light, Dark, E-Ink, and Print | At `scrollLeft = 0`: left shadow hidden, right shadow visible (`12px`, clipped flush to table height); mid-scroll: both visible (left shadow sits cleanly at right edge of sticky col 1 in 2D mode); max-scroll: right shadow hidden; in E-Ink & Print: **0 shadows rendered**. |
| **`QC-07`** | **T6 Top-Right Hover Pill vs Top-Right `<th>` Text** | Dense table with right-aligned short numeric text in the rightmost `<th>` (`覆盖率`) at rest vs `:hover` | At rest: `opacity === 0` (`0` visual footprint, zero persistent bar). On hover: `[⤢ \| TSV]` pill floats at `top: -21px; right: 6px; z-index: 5`, **zero pixel collision/occlusion** over `覆盖率` header glyphs (`L-021`), crisp legible contrast in both Light and Dark modes, and transient `✓ 已复制` state fits without clipping. |
| **`QC-08`** | **94vw × 90vh Fullscreen Modal Header & 2D Scroll** | `VP-DESKTOP-DARK` modal open on 10-col × 24-row matrix, scrolled vertically & horizontally | Modal bounding box matches `94vw × 90vh` (`±2px`); single `44px` header has only title + `复制 TSV` + single `×` close (no duplicate Obsidian close icon, no `X rows × Y cols` badge); `Esc` closes cleanly; scrolled 2D corner cell & thin dark scrollbars align cleanly. |
| **`QC-09`** | **E-Ink High-Contrast Dense Inspection** | `VP-EINK-LANDSCAPE` (`1024×768`) & `VP-EINK-PORTRAIT` (`768×1024`) zoomed on table header, cell grid, inline code, and Callout | Computed styles confirm `backgroundColor: rgb(255, 255, 255)` on canvas/td, `rgb(214, 232, 255)` (`#D6E8FF`) on `th`, `rgb(0, 0, 0)` text & borders (`2px` th / `1.5px` td), `boxShadow: "none"`, `transitionDuration: "0s"`, zero faint gray text anywhere. |
| **`QC-10`** | **Settings Tab Responsive Stacking & Scope Separation (`v1.16.x` + `1.5+` Fallback)** | Settings Tab at `2560px`, `1440px`, `1024px`, `768px`, and `390px` (Light, Dark, and E-Ink) testing BOTH native `app.saveLocalStorage` (`v1.16.x`) and fallback `window.localStorage` (`1.5–1.6`) | Top status pill + warm-amber `本机屏幕专属档案 (仅本机生效 · 不同步)` visually distinct from cool-slate `跨设备全库共享设置 (随 Vault 同步 · data.json)`; 4K range (`960–3200` + `0` 无上限) renders cleanly; zero overlapping labels/sliders/dropdowns; zero horizontal scroll at `768px` and `390px`; toggling E-Ink or `deviceMaxBreakoutWidthPx` writes ONLY device-local storage (`data.json` byte-identical, zero `TypeError`). |
| **`QC-11`** | **Context Isolation & Print / PDF Fallback** | Table nested inside `.callout`, `blockquote`, `li`, `.hover-popover`, plus `VP-PRINT` (`@media print` & `.print`) | Nested tables have `marginLeft === 0` and `right <= parent.right` (never break out of callout/list); under `VP-PRINT`, breakout tables reset to `width: 100%; marginLeft: 0`, `position: static` on `thead th`, zero clipped columns, zero hover pills or overflow shadows. |
| **`QC-12`** | **KaTeX + Inline Image + Tabular Numeric Auto-Align** | Table mixing `.katex-html` + hidden `.katex-mathml`, `<img>` (`120px`), `¥12,450.50` / `98.4%` / `1.2 ms`, explicit `:---:` centered col, and bare semver `1.13.0` / IPv4 `127.0.0.1` / date `2026-12-26` | KaTeX column is NOT over-widened by hidden `.katex-mathml`; image column fits `120px` cleanly; currency/percent/ms columns auto right-align (`text-align: right; tabular-nums`); explicit center col stays centered; semver, IPv4, and ISO dates stay **left-aligned** with `tabular-nums`. |
| **`QC-13`** | **4K Display Ergonomics, Integer-Pixel Symmetry & Modal Anti-Overstretch (`D-007`)** | `VP-4K-SINGLE` (`2560×1440 @ 1.5x` & `3840×2160`) + `VP-4K-SPLIT` (`2×1280px`) with 6-col (`W_ideal ~ 1320px`) and 14-col (`W_ideal ~ 2900px`) tables | Default cap holds 14-col table cleanly at integer `1440px`; local override `2400` / `0` unlocks wider breakout without writing `data.json`; computed `marginLeftPx` is strictly an integer (`Number.isInteger(marginLeftPx)`) with crisp `1px` borders under `1.5x` DPR; in `VP-4K-SPLIT` neither pane bleeds across the split divider; in Fullscreen Modal on `3840px` viewport, 6-col table stays centered at `~1384px` (zero `3600px` empty-chasm overstretch) while 14-col table utilizes up to `94vw`. |
| **`QC-14`** | **`T7` Manual Header Column Splitter Zero-Coupling, Sticky Sync & Live Preview Overlay** | Reading View (`VP-DESKTOP-LIGHT` & `VP-DESKTOP-DARK`), 2D Sticky Col 0 (`.rmd-scroll-2d`), Fullscreen Modal, CM6 Live Preview (`VP-SPLIT-GUTTER`), E-Ink (`VP-EINK-LANDSCAPE`), and Print (`VP-PRINT`) | ① At rest: all `.rmd-col-resizer` handles have `opacity === 0` (`0` visual noise, empty text); hovering seam `1` reveals centered `4px × 18px` capsule + `1px` guide line (`100%` unclipped across sticky `th` boundaries). ② Dragging seam `1` by `+60px`: `|ΔW_1 - 60| <= 0.5px`, `|ΔW_2 + 60| <= 0.5px`, `|(W_1' + W_2') - (W_1 + W_2)| <= 0.5px`, **every non-adjacent column $k \notin \{1, 2\}$ drifts `<= 0.5px` (target `0.00px`)**, total `table` width & breakout `marginLeftPx` drift `<= 0.5px` (`0.00px`), and `T6` `aria-sort` stays unchanged on release. ③ Narrowing a compact/numeric column to `48px` wraps safely multi-line with zero horizontal text bleed into adjacent columns. ④ Dragging seam `0` on `.rmd-scroll-2d.rmd-has-sticky-col` updates `--rmd-sticky-col-w` in lockstep with `th[0].width`. ⑤ `dblclick` restores `SmartTableSizer` widths and clears `.rmd-manual-resized`. ⑥ CM6 Live Preview mounts `.rmd-lp-resizer-layer` strictly outside `table.table-editor` (`0` nodes inside `table.table-editor` / `<th>`), clears top `8px` `.table-col-drag-handle` zone, hides under `:focus-within`, and preserves manual widths across cell edits. ⑦ E-Ink renders solid `#000000`/`#0D5BD9` handle with `transitionDuration === "0s"`; Print hides all handles and resets `.rmd-manual-resized` to `100%` width. |
| **`QC-15`** | **`A3` Pure-Reading Zero-Interference Default vs Review Mode 6-Intent Bubble, Inline Markers & Mermaid Node Intercept** | `VP-DESKTOP-LIGHT` & `VP-DESKTOP-DARK` Reading View with prose, CJK wide table, and Mermaid SVG diagram | ① **Pure Reading Default (`reviewAnnotationMode = false`)**: Selecting text inside a paragraph AND inside a `<td>` cell renders **0** `.rmd-ann-bubble` elements (`Ctrl+C` selection undisturbed); only the discreet top-right `.rmd-ann-pill` (`✎ 批注`) is visible without overlapping `700px` prose or table headers. ② **Review Mode ON (Prose & Table Cell)**: Toggling `✎ 批注` ON and selecting text pops `.rmd-ann-bubble` (`z-index: 9`) with all 6 intents (`修改`/`补充`/`删除`/`细化`/`重构`/`提问`) cleanly clamped inside pane bounds; `mousedown` preserves native selection; clicking `修改` opens compact `.rmd-ann-popover` (`Ctrl+Enter` saves) and stamps non-destructive `<mark class="rmd-ann-mark">`; annotating a table cell stamps `.rmd-ann-cell-marked` with `表格(行: \`...\`, 列: \`...\`)` and **0** pollution in `extractCellVisibleText()`. ③ **Mermaid Node Intercept**: Clicking a `<g class="node">` inside Mermaid SVG in Review Mode pops the 6-intent bubble anchored to that node (`Mermaid(节点: \`...\`)`) with secondary `⤢ 放大` button (zoom modal does NOT auto-open); clicking `⤢ 放大` launches `DiagramZoomModal` cleanly. |
| **`QC-16`** | **`A3` Collapsible In-Leaf Drawer, Breakout Re-Centering, Bidirectional Sync, E-Ink `L-049` & Print Reset** | `VP-DESKTOP-LIGHT`, `VP-DESKTOP-DARK`, `VP-4K-SINGLE`, `VP-EINK-LANDSCAPE`, `VP-EINK-PORTRAIT`, `VP-MOBILE` (`390px`), and `VP-PRINT` | ① **Desktop Flex Drawer + Breakout Re-Center (`>= 900px` leaf)**: Opening the `320px` `.rmd-ann-drawer` narrows `.markdown-preview-view` cleanly -> `BreakoutLayoutManager` re-measures so wide tables stay centered (`|center(table) - center(prose)| <= 1px`) with **0px page horizontal overflow** (`scrollWidth <= clientWidth`); Storage Badge (`同目录 .annotations.md` vs `插件目录·镜像保护`), `[ 复制 AI 指令 ]`, `[ 清空 ]`, 7 intent filter chips, and cards render crisply with zero clipped controls. ② **Narrow / Mobile Overlay (`< 900px` leaf)**: On `768px` and `390px`, drawer switches automatically to `.rmd-ann-drawer--overlay` (`width <= 92%`, `z-index: 8`, `0px` horizontal scroll). ③ **Bidirectional Sync & Clear**: Clicking a card scrolls the annotated target into view and activates `.rmd-ann-pulse`; inline edit updates card cleanly; clearing all removes inline markers and deletes the `.annotations.md` artifact. ④ **E-Ink (`L-049`) & Print**: Under `body.rmd-eink-mode`, drawer/bubble/cards render `#FFFFFF` fill + `#000000` ink + `2px` borders + pastel+`#000000` on ALL 6 intent chips (`boxShadow: "none"`, `transitionDuration: "0s"`); under `VP-PRINT`, `.rmd-ann-pill`, `.rmd-ann-drawer`, and `.rmd-ann-bubble` have `display: none` and `.rmd-ann-mark` backgrounds/borders are stripped. |
| **`QC-17`** | **`M1+` Authentic Obsidian Mermaid Fullscreen Parity (`[ ⤢ ]` Pill, Async RV/LP & `15%–600%` Inspector)** | Reading View (`div.el-pre > div.mermaid`, async `pre.language-mermaid -> div.mermaid` with `.copy-code-button`, nested `.callout .mermaid`), CM6 Live Preview (`.cm-embed-block.cm-lang-mermaid` + Lucide `.edit-block-button`), Light/Dark/E-Ink/Mobile/Print, and Phase 5 Review Mode | ① **Authentic RV Sync & Async Swap (`0` `.svg-icon` Hijack)**: Real `div.el-pre > div.mermaid` and async swapped `pre.language-mermaid -> div.mermaid` break out symmetrically (`centerDelta === 0px`), never mount `[ ⤢ ]` on `.copy-code-button > svg.svg-icon`, reveal `[ ⤢ ]` at `top: -21px; right: 6px` on hover (`opacity: 0 -> 1`), and open `DiagramZoomModal`. ② **Nested Callout**: `.callout .mermaid` stays contained (`marginLeft === 0px`, no breakout) while still providing `[ ⤢ ]` fullscreen zoom. ③ **CM6 Live Preview**: Initial & dynamically mounted `.cm-embed-block.cm-lang-mermaid` place `[ ⤢ ]` at `top: 6px; right: 42px` (`8px` clear of `.edit-block-button`, `0` overlap, `0` `.svg-icon` hijack), opening modal with `cm6EnteredSourceEdit === false`. ④ **`DiagramZoomModal` (`15%–600%`)**: `94vw × 90vh` (`Seam Lock #1`), `5/5` `<foreignObject>` labels non-zero, internal `<style>` preserved, cursor-centered wheel zoom drift `< 0.001`, `[ 1:1 ]` (`100%`), `[ 适应窗口 ]`, drag-pan, `Esc` close; E-Ink `#ffffff`/`#000000`/`0s`/`3px` frame; Print hides `.rmd-hover-actions`. ⑤ **Review Mode Parity**: Clicking a real `.el-pre > .mermaid > svg` node in Review Mode opens 6-intent bubble + `⤢ 放大` with `noteWrites === 0`. |

---

## 7. Implementation Hand-Off Notes for Phase 0–3 (`@planner` & MISSION II)

1. **CSS File Budget & Structure**: Keep `styles/styles.css` modularly commented (`/* 1. Tokens */`, `/* 2. Smart Table Sizing */`, `/* 3. Breakout & 3-Branch Freeze */`, `/* 4. Hover Actions & Modals */`, `/* 5. Settings Tab */`, `/* 6. Prose Readability M1-M6 */`, `/* 7. E-Ink High-Contrast Profile */`, `/* 8. Print / PDF Reset */`, `/* 9. AI Review Annotation Suite A1-A4 */`), strictly unlayered and Chromium-85-clean, so the complete 6-phase release bundle (`manifest.json` + `main.js` + `styles.css`) stays comfortably within **`D-013`** (`< 50 KB` Gzip L9 AND `< 172 KB` raw UTF-8).
2. **Playwright Visual Harness Tokens**: Because MISSION II Playwright tests run in standalone Chromium outside Electron, the test harness HTML fixture MUST define Obsidian's `.theme-light` and `.theme-dark` base variables (`--file-line-width: 700px`, `--background-primary`, `--background-secondary`, `--background-modifier-border`, `--text-normal`, `--text-muted`, `--interactive-accent`, `--table-*`, `--scrollbar-*`) matching §3's Light/Dark columns, plus authentic `.workspace-leaf-content`, `.markdown-preview-view`, `.markdown-preview-sizer`, `div.el-table`, `.cm-scroller`, `.cm-gutters`, `.cm-embed-block.cm-table-widget`, `.table-wrapper`, `table.table-editor`, `.table-col-btn`, `.table-row-btn`, and `.metadata-container` DOM trees from `docs/02_upstream_research_and_contracts.md`.
3. **Zero-Mutation Invariant Verification**: All visual states (sort icons, hover pills, modal clones, M5 properties collapse, M2 CSS spacing) operate exclusively on live rendered DOM and memory — vault `.md` file content hashes remain 100% unchanged.
