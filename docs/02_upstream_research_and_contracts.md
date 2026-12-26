# Obsidian Readable MD — Upstream Research & Platform Contract Dossier

> **Document Path**: `docs/02_upstream_research_and_contracts.md`  
> **Baseline Reference**: `docs/01_obsidian_readable_md_architecture_and_design.md`  
> **Upstream Audited Repo (Read-Only)**: `/home/springtian/code_projects/notesync`  
> **Primary Active Production Runtime (`D-006` Amended & `D-007`)**: **Obsidian `v1.16.x`** on **4K Desktop Displays** (modern Electron / Chromium `140+`, npm typings `obsidian@1.16.0`), paired with **Onyx Boox Nova3 Color (Android 10 WebView / `Chromium 85.0.4178.0`)** & full backward compatibility down to `minAppVersion: "1.5.0"`  
> **Status**: Ground-Truth Verified — Updated for Amended `D-006` (`Obsidian v1.16.x`) & `D-007` (4K Display Ergonomics) (MISSION I Gate 0 Deliverable)

---

## Executive Summary & Verified Discrepancies vs. `docs/01`

Forensic excavation of `/home/springtian/code_projects/notesync` and verification of official Obsidian TypeScript APIs, DOM trees, CSS tokens, 4K display ergonomics (`D-007`), and Chromium 85–140+ feature matrices surfaced **10 concrete deltas / edge cases** that Phase 0–3 plans MUST incorporate so zero rework occurs in MISSION II:

| # | Area | `docs/01` Assumption / Draft | Ground-Truth Verified Reality | Mandatory Design Resolution |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **CJK Regex & `notesync` Parity** | `docs/01` §2.1 lists `/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u30ff\uac00-\ud7af]/`; omits `notesync`'s single-col `360px` cap & exact `colspan` `th` formulas. | `notesync` `reader-ofm.js:798` uses `/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/`. Note `\u3000-\u30ff` is already a strict subset of `\u2e80-\u9fff` (`0x2E80..0x9FFF`), while `\uac00-\ud7af` (Hangul) is a real new extension. `reader-ofm.js:933` caps 1-col tables at `Math.min(totalMinPx, 360)` and `:854-864` gives exact `hasSpan` `th` floors. | Deduplicate regex to `/[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/` (identical coverage, cleaner); **preserve** `notesync`'s 1-col `360px` cap and exact `hasSpan` `th` floor formulas. |
| **2** | **`app.saveLocalStorage` Availability (`D-006` Amended)** | `docs/01` §6.2 invokes `app.saveLocalStorage("readable-md:device-profile")` directly. | Native in active desktop runtime **Obsidian `v1.16.x`** (added in `obsidian@1.8.7`), but absent in older `1.5.x–1.8.6` installs; `loadLocalStorage` returns `any \| null` (object or string). | Pin `devDependencies.obsidian: "1.16.0"` (matching `v1.16.x`), keep `manifest.json` `minAppVersion: "1.5.0"`, and route all device-local persistence through `DeviceStorageAdapter` (native `app.loadLocalStorage`/`saveLocalStorage` on `v1.16.x`, defensive `window.localStorage` fallback keyed by `${appId \|\| vault.getName()}:readable-md:device-profile` on `< 1.8.7`). |
| **3** | **`text-autospace` & Modern CSS Coverage** | `docs/01` §5.2 M2 relies on native CSS `text-autospace: normal`. | **`text-autospace` shipped in Chrome 140** — works natively on modern **Obsidian `v1.16.x`** desktop, while older Obsidian `1.5–1.9` (`Chr 114–138`) and Android 10 WebView (`Chr 85`) lack it. | Guard M2 `text-autospace: normal`, `text-wrap: pretty` (`Chr 117+`), and `text-wrap: balance` (`Chr 114+`) inside explicit `@supports` blocks (zero `.md` mutation; full benefit on `v1.16.x`, zero breakage on `Chr 85`). |
| **4** | **Chromium 85.0.4178.0 Hard Bans** | `docs/01` specifies ES2018 target and `@supports` for M2, without listing banned CSS/DOM APIs. | Per `notesync` `L-049`/`L-050`, Chromium `85.0.4178.0` crashes on ES2020 syntax (`??=`, `??`, `?.`, `#private`), lacks runtime APIs (`replaceChildren`, `.at()`, `Object.hasOwn`, `replaceAll`, `scrollTo({behavior:"instant"})`), and silently ignores CSS `@layer`, `:has()`, `:is()`, `light-dark()`, `inset:`, `overflow-x: clip`, `scrollbar-width`. | Build with `esbuild --target=es2018`, ban ES2020+ DOM/JS runtime APIs via lint/AST gate, ban `@layer`/`:has()`/`:is()`/`light-dark()`/`inset:`/`overflow-x: clip` in `styles.css`, stamp `.rmd-table-headerless` via JS instead of `:has(> thead)`, and pair `scrollbar-width: thin` with `@supports not (scrollbar-color: auto)` `::-webkit-scrollbar` fallback. |
| **5** | **Numeric Regex False Positives** | `docs/01` §2.3 uses `\d[\d,._]*` which matches bare semver `1.13.0`, IPv4 `127.0.0.1`, and dot dates `2026.12.26`. | Multiple dots inside `\d[\d,._]*` misclassify version strings and IP addresses as right-aligned numbers, while missing `±`, `<`/`≤`, `μs`/`KiB`/`MiB`/`GiB`. | Upgrade regex to allow at most one decimal point (`(?:\.\d+)?`), support grouped/plain numbers and engineering prefixes/units, and explicitly exclude multi-dot tokens. |
| **6** | **Sticky Borders Under `border-collapse: collapse`** | `docs/01` §5.1 T3 specifies sticky `thead th` and sticky first column without specifying border collapse model. | In Chromium, `border-collapse: collapse` drops or flickers sticky `th`/first-col borders during scroll. Using `box-shadow` alone fails in E-Ink mode (`box-shadow: none !important`). | Use `border-collapse: separate; border-spacing: 0;` on `.rmd-table-sticky` tables with explicit bottom/right borders on sticky `th`/`td` (works identically in Light, Dark, and E-Ink modes). |
| **7** | **Obsidian 1.7.2+ Deferred Views** | `docs/01` does not mention `DeferredView` when enumerating `MarkdownView` leaves. | Since Obsidian `1.7.2`, background tabs hold `DeferredView` placeholders; `leaf.view.getViewType() === "markdown"` followed by unsafe cast throws at runtime. | Always narrow leaves using `leaf.view instanceof MarkdownView` and bind observers reactively on `active-leaf-change` + `layout-change`. |
| **8** | **Export to PDF Post-Processor Scope** | `docs/01` §3.2 mentions `@media print` reset only. | During Obsidian **Export to PDF** (`printToPDF`), `registerMarkdownPostProcessor` may pass the entire `.markdown-preview-view.markdown-rendered` element rather than isolated section divs, and Obsidian also uses `.print` container styling. | Make Reading View post-processor idempotent over arbitrary subtrees (`el.querySelectorAll("table")`), skip breakout when `el.closest(".print")`, and reset breakout/sticky/overlays under BOTH `@media print` AND `.print`. |
| **9** | **Live Preview CM6 Mutation Loop & Handle Integrity** | `docs/01` §4 calls for a controlled `MutationObserver` on `.cm-content` without specifying attribute-filter or fingerprint guards. | Obsidian 1.5+ `.cm-table-widget` embeds nested `.cm-editor` cells inside `.table-cell-wrapper` and continuously mutates DOM attributes on focus/typing; observing `attributes: true` triggers infinite loops with our own style writes. | Restrict `MutationObserver` to `childList: true, subtree: true`, guard with an `isApplying` re-entrancy lock + content/geometry fingerprint cache, freeze completely when `widget.matches(":focus-within")`, and re-evaluate in a single `rAF` on `focusout`. |
| **10** | **4K Display Ergonomics (`D-007`)** | `docs/01` §3.2 fixes default `1440px` breakout cap without integer-px rounding or 4K `94vw` modal width ceiling. | On 4K monitors (`2560–3840px`, `125%–200%` DPR), odd `0.5px` negative margins blur `1px` table borders, `1440px` can feel tight for wide matrices on a 4K desktop, and a `94vw` (`3600px`) modal stretches 5-col tables into empty chasms (`L-045`). | Keep synced default `1440px`, allow **`960–3200px` + `0` (无上限)** in synced & device-local overrides; compute integer `deltaPx = Math.floor(...)` (`marginLeftPx = -deltaPx`, `targetWidthPx = proseWidthPx + 2 * deltaPx`); shrink-wrap 4K modal width to `clamp(640px, W_ideal + 48px, 94vw)`. |

---

## 1. Upstream `notesync` Forensic Excavation (Verbatim-Verified)

All facts below were extracted read-only from `/home/springtian/code_projects/notesync`.

### 1.1 `NS.OFM.enhanceProseTables()` Verbatim Implementation Analysis

- **Source Location**: `notesync/src/notesync/web/static/reader-ofm.js:797–935`
- **Decision / Lesson Traceability**: `D-027` (`DECISIONS.md:346–356`), `L-046` (`LESSONS_LEARNED.md:483–496`)
- **Automated Verification in Upstream**: `notesync/tests/test_reader_b3.py:2818–3133` (real Node VM execution across 9 synthetic tables verifying all 4 tiers, `colspan`, guarded skips, empty tables, headerless tables, 1-col `<= 360px` cap, and double-invocation idempotency).

#### Exact Verbatim Formulas & Constants in `notesync`

1. **CJK / Fullwidth Regex** (`reader-ofm.js:798`):
   ```js
   const CJK_FULLWIDTH_CHAR_RE = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/;
   ```
   - `measureVisualUnits(rawText)` (`:800–808`): collapses whitespace via `.replace(/\s+/g, " ").trim()`, returns `0` if empty, sums `1.85` per char matching `CJK_FULLWIDTH_CHAR_RE` else `1.0`.
2. **Long Unbroken Token Probe** (`:810–821`):
   - Returns `true` if any descendant `<code>` has `textContent.trim().length >= 22`, OR any whitespace-split token of `cell.textContent` has `length >= 22 && !CJK_FULLWIDTH_CHAR_RE.test(tk)`.
3. **Percentile Formula** (`:823–827`):
   ```js
   function percentile(sortedNums, p) {
     if (!sortedNums.length) return 0;
     const idx = Math.min(sortedNums.length - 1, Math.max(0, Math.ceil(sortedNums.length * p) - 1));
     return sortedNums[idx];
   }
   ```
   - Note: Uses **nearest-rank ceiling index** (`ceil(n * 0.85) - 1`) over **non-zero** sampled cells (`if (u > 0) cellUnits.push(u)`), sampling at most the first `60` body rows (`bodyRows.slice(0, 60)`). Empty cells do NOT dilute `P85`.
4. **Skip & Empty Guards** (`:831–843`):
   - Skips `table.classList.contains("base-table")` and `table.closest(".base-widget, .mermaid-box, .prose-table-wrap")`.
   - Checks emptiness **BEFORE** wrapping (`L-046`): requires `firstRow && firstRow.cells && firstRow.cells.length > 0`.
5. **Header Detection** (`:867–877`):
   - `hasThead = Boolean(thead && thead.rows && thead.rows.length)`
   - `firstRowIsHeader = hasThead || headerCells.every((c) => c.tagName === "TH")`
   - Excludes ALL rows in `thead.rows` when `hasThead` is true (supports multi-row `thead`), else slices `allRows.slice(1)` if `firstRowIsHeader`, else uses all rows (headerless table -> `headerUnits = 0`).
6. **Span Fallback (`colspan > 1 || rowspan > 1`)** (`:850–865`):
   - Skips `<colgroup>` injection entirely; iterates all `<th>` elements:
     - If `u > 18`: adds `.is-wrap-th`, sets `th.style.minWidth = Math.round(Math.min(220, Math.max(120, u * 7.5 + 24))) + "px"`.
     - Else: sets `th.style.minWidth = Math.round(Math.max(72, u * 8.8 + 28)) + "px"`.
7. **4-Tier Column Sizing** (`:893–921`):
   - **Tier 1** (`maxUnits <= 12 && headerUnits <= 13`): `minPx = round(clamp(72, max(headerUnits, maxUnits) * 8.8 + 28, 156))`; `weight = max(8, max(headerUnits, maxUnits) * 1.1)`; `cellClass = maxUnits <= 11 ? "col-compact" : "col-short-text"`.
   - **Tier 2** (`p85Units <= 24 && maxUnits <= 34`): `minPx = round(clamp(116, max(headerUnits * 8.4, p85Units * 7.2) + 28, 220))`; `weight = max(14, p85Units * 1.15)`; `cellClass = "col-short-text"`.
   - **Tier 3** (`p85Units <= 54`): `minPx = round(clamp(168, max(headerUnits * 8.0, min(p85Units, 34) * 7.0) + 28, 270))`; `weight = clamp(22, p85Units * 1.05, 46)`; `cellClass = ""`.
   - **Tier 4** (`p85Units > 54`): `minPx = 260`; `weight = clamp(36, p85Units * 0.9, 72)`; `cellClass = ""`.
   - **Long code floor**: if `hasLongCode && minPx < 168` -> `minPx = 168`; if `cellClass === "col-compact"` -> `cellClass = ""`.
   - **Header rule**: on `headerCell.tagName === "TH"`: if `headerUnits > 18` -> add `.is-wrap-th`; else if `headerUnits > 0` -> `minPx = max(minPx, round(min(240, headerUnits * 8.4 + 28)))`.
8. **DOM Injection & Single-Col Cap** (`:923–934`):
   - Removes existing `:scope > colgroup`, builds `<colgroup>` with `<col style="width: X.XX%; min-width: Ypx">`, sets `headerCells[idx].style.minWidth = Ypx`, inserts `<colgroup>` as `table.firstChild`, and sets:
     ```js
     table.style.minWidth = colCount === 1 ? `${Math.min(totalMinPx, 360)}px` : `${totalMinPx}px`;
     ```
9. **Upstream Prose Table CSS** (`app.css:2676–2753`):
   - `.prose-table-wrap`: `overflow-x: auto; border: 1px solid var(--border); border-radius: var(--radius-sm);`
   - `th`: `white-space: nowrap; vertical-align: middle; padding: 9px 12px;` (`th.is-wrap-th`: `white-space: normal; word-break: keep-all; overflow-wrap: break-word;`)
   - `td`: `vertical-align: top; padding: 8px 12px; overflow-wrap: break-word; word-break: normal;`
   - `td.col-compact`: `white-space: nowrap;`
   - `td.col-short-text`: `word-break: keep-all; overflow-wrap: break-word;`
   - `code` inside table: `overflow-wrap: anywhere; word-break: normal;`
   - **Confirmed absence in `notesync`**: `notesync` did **NOT** implement horizontal overflow fade shadows (`scrollLeft` shadow state), sticky `thead th` on prose tables (only on `.base-table`), sticky first column, or numeric auto-alignment — those are net-new evolutions in `obsidian-readable-md`.
   - **Confirmed Chromium 85 pitfall in `notesync` `app.css:2742`**: `notesync` used `.prose-table-wrap > table:not(:has(> thead)) > tbody:first-of-type tr:first-child > :is(td, th)` to strip top border on headerless tables (`L-046`). Both `:has()` (Chr 105+) and `:is()` (Chr 88+) fail on Chromium 85!

---

### 1.2 Exact Algorithm Comparison Table (`notesync` Original vs. `docs/01` vs. Locked Target Contract)

| Dimension | `notesync` Original (`reader-ofm.js`) | `docs/01` Architecture Spec | Locked `obsidian-readable-md` Implementation Contract |
| :--- | :--- | :--- | :--- |
| **CJK / Fullwidth Regex** | `/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/` | `/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u30ff\uac00-\ud7af]/` | `/[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/` (drops redundant `\u3000-\u30ff` subset of `\u2e80-\u9fff`; retains Hangul `\uac00-\ud7af`). |
| **Cell Visual Width** | Plain `cell.textContent` (1.85× CJK, 1.0× ASCII). | Skip `.katex-mathml`, `.cm-formatting`, `aria-hidden="true"`, `display: none`; `.katex-html` -> `offsetWidth / 8.2` (fallback visible text `× 1.15`); `img`/`svg` -> `width / 8.2`. | Exact `docs/01` tree-walker + handle zero `offsetWidth` in detached/jsdom tests cleanly via `width` attr / fallback formula; also skip Obsidian Live Preview `.table-col-btn` / `.table-row-btn` / drag handles if nested. |
| **Long Token Detection** | `<code>` `len >= 22` OR non-CJK whitespace token `len >= 22` via `cell.textContent`. | Same threshold (`>= 22`). | Run on **normalized visible text** (excluding `.katex-mathml` / `.cm-formatting` so LaTeX source doesn't falsely trigger `hasLongCode`) + visible `<code>` elements. |
| **Sampling & `P85`** | First `60` body rows, non-zero cells only, `ceil(n * 0.85) - 1`. | First `60` rows, `P85` of non-empty cells. | Exact `notesync` nearest-rank ceiling `percentile(sorted, 0.85)` over non-zero cells (`<= 60` rows). |
| **4-Tier Thresholds & Weights** | Tier 1–4 exact constants (`minPx` & `weight` in §1.1). | Identical formulas; classes renamed `.rmd-col-compact`, `.rmd-col-short`, `.rmd-wrap-th`. | **100% formula-identical** to `notesync` + new `.rmd-*` class namespace (`rmd-col-compact`, `rmd-col-short`, `rmd-wrap-th`, `rmd-col-numeric`). |
| **Single-Column Cap** | `colCount === 1 ? Math.min(totalMinPx, 360) : totalMinPx`. | Not explicitly mentioned. | **Preserve `Math.min(totalMinPx, 360)`** for 1-col tables so 390px mobile viewports never horizontally overflow. |
| **`colspan`/`rowspan` Fallback** | Skip `<colgroup>`; `th` `min-width`: `u > 18` -> `clamp(120, u*7.5+24, 220)` + wrap class; else `max(72, u*8.8+28)`. | Skip `<colgroup>`, apply visual-unit `min-width` floor to `th`. | **Preserve exact `notesync` `hasSpan` formulas** and mark table `.rmd-table-spanned` (also disable T6 sorting on spanned tables!). |
| **Numeric Auto-Align (T4)** | Not implemented. | Full table `tabular-nums`; if no explicit `align` and `>= 2` non-placeholder cells with `>= 80%` numeric match -> `.rmd-col-numeric` (`text-align: right; white-space: nowrap`). | Upgrade regex to forbid multi-dot semver/IPs (`1.13.0`, `127.0.0.1`, `2026.12.26`), support `±`/`<`/`≤`/`>`/`≥` & `μs`/`KiB`/`MiB`/`GiB`, check both `align` attr and `style.textAlign` (Obsidian renders Markdown `---:` as `style="text-align: right"` or `align="right"`!). |
| **Headerless Table Styling** | CSS `:not(:has(> thead))` + `:is(td, th)` (**broken in Chr 85**). | Not explicitly specified. | JS stamps `.rmd-table-headerless` on tables with `!firstRowIsHeader`; CSS uses pure Chr-85-safe `.rmd-table-headerless` selectors (zero `:has()`, zero `:is()`). |
| **DOM Mutation Strategy** | Always wraps `<table>` in new `<div class="prose-table-wrap">` + injects `<colgroup>`. | Reading View: `<colgroup>` + top-level `div.el-table` (or `.rmd-table-host`); Live Preview: **zero `<colgroup>`**, **zero wrapper**, write `width`/`minWidth` to first-row cells + breakout on `.cm-table-widget`. | **Reading View**: decorate `div.el-table` as `.rmd-table-host`; inject inner `.rmd-table-scroll` ONLY for overflowing / nested tables (non-overflowing top-level tables keep `overflow: visible` so T3 sticky `th` binds natively to `.markdown-preview-view`!). **Live Preview**: strict zero-`<colgroup>`, zero-wrapper, first-row cell sizing + `.cm-table-widget` breakout + `:focus-within` freeze. |
| **Table Breakout (`W_ideal`)** | None (RAM-only full-width document toggle). | 3-zone symmetrical breakout (`W_ideal <= W_prose`, `W_prose < W_ideal <= W_avail`, `W_ideal > W_avail`) with `W_ideal = sum(max(minPx, round(weight * 9.5 + 32)))`. | Exact `docs/01` formula + guard when Readable Line Length is OFF (`Δ_left == 0 && Δ_right == 0` -> `Δ_max = 0` -> stays `100%`, zero negative margin). |
| **T3 3-Branch Sticky / Overflow Split** | None on prose tables. | ① Fit in breakout: NO `overflow-x: auto`, sticky `thead th` to main pane; ② Overflow + `< 18` rows: horizontal scroll only (no vertical trap); ③ Overflow + `>= 18` rows: 2D `max-height: 75vh; overflow: auto` with sticky `thead th` + sticky 1st col (`<= 220px`). | Implement all **3 explicit CSS state classes** (`.rmd-scroll-none`, `.rmd-scroll-x`, `.rmd-scroll-2d`) + `border-collapse: separate; border-spacing: 0;` on sticky tables + `.rmd-sticky-first-col` only when `colSpecs[0].minPx <= 220` and `!hasSpan`. |

---

### 1.3 `notesync` `eink.css` Exact Token & Discipline Inventory (`D-029`, `L-049`–`L-051`)

Extracted verbatim from `notesync/src/notesync/web/static/eink.css` (894 lines):

- **Core Surface & Ink Tokens** (`eink.css:235–276`):
  - Canvas / Background / Surface: `#FFFFFF` (`color-scheme: light`)
  - Primary / Muted / Faint Ink: `#000000` (eliminates washed-out grays on 16-level Kaleido Plus E-Ink panels)
  - Font smoothing: `-webkit-font-smoothing: none`
  - Focus ring: `outline: 3px solid #0D5BD9; outline-offset: 2px;`
  - Links: `#0D5BD9`, underlined, `font-weight: 600`
- **Hard Motion & Effect Suppression** (`eink.css:256–267`):
  - `transition: none !important; animation: none !important; box-shadow: none !important; text-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; filter: none !important; scroll-behavior: auto !important;`
- **High-Contrast Table Grid** (`eink.css:663–695`):
  - Outer container border: `2px solid #000000`, background `#FFFFFF`
  - Header `th`: `background: #D6E8FF !important; color: #000000 !important; font-weight: 800; border: 2px solid #000000 !important; padding: 8px 10px;`
  - Body `td`: `background: #FFFFFF !important; color: #000000 !important; border: 1.5px solid #000000 !important; padding: 7px 10px; vertical-align: top;`
  - Zero zebra stripes (solid pure white `#FFFFFF` body cells prevent stippled E-Ink dithering artifacts).
- **Typography, Blockquote, Code & Callouts** (`eink.css:362–660`):
  - `h1`: `border-bottom: 2.5px solid #000000`, `h2`: `border-bottom: 1.5px solid #000000`, headings `font-weight: 800; color: #000000`
  - `blockquote`: `border-left: 4px solid #000000; background: #F5F5F5; color: #000000`
  - Inline `code`: `background: #F2F2F2; border: 1px solid #BBBBBB; color: #000000`
  - Fenced `pre`: `background: #F5F5F5; border: 2px solid #000000; color: #000000`
  - **BOOX-Safe Semantic Palette** (pastel background + `#000000` bold text + `2px` saturated border — NEVER white text on dark fill, because BOOX NeoBrowser/WebView font-darkening turns white-on-dark badges unreadable per `L-049`):
    - Info / Accent: bg `#D6E8FF`, border `#0D5BD9`
    - Success / Safe: bg `#D4F3DF`, border `#137A3A`
    - Warn / Local: bg `#FFE5C2`, border `#C96A00`
    - Danger / Error: bg `#FAD8D8`, border `#C62828`
    - Secondary / Plum: bg `#ECDCF9`, border `#6A329F`
- **Mermaid / SVG Concrete Hex Overrides** (`eink.css:707–745`):
  - Pure white `#FFFFFF` SVG canvas, `#000000` stroke/text/lines, `2px solid #000000` container border, `#D6E8FF` alt fill.
- **Hard Chromium 85 CSS Discipline** (`eink.css:1–5`, `L-049`):
  - Intentionally **unlayered** (zero `@layer`).
  - Zero `:has()`, zero `:is()`, zero `light-dark()`, zero `inset:` shorthand (always explicit `top`/`right`/`bottom`/`left`), zero `overflow-x: clip`, zero `body { overflow: hidden }`.

---

### 1.4 `07_reader_ux_principles_and_design_preferences.md` & `app.css` Prose Patterns

- **UX Charter Binding Rules** (`notesync/docs/07_reader_ux_principles_and_design_preferences.md`):
  1. **Single Source of Truth**: No duplicated settings toggles or redundant table status badges.
  2. **Human-First Copy**: Settings labels/descriptions in plain natural Chinese (no raw internal terms like `CM6 MutationObserver`, `P85 quantile`, `ResizeObserver`, `appId` leaked as primary labels — use intuitive reading descriptions, tucking technical hints concisely into descriptions only where helpful).
  3. **Frequency-Driven Progressive Disclosure (L1 / L2 / L3)**:
     - L1: Seamless rendered content (tables, prose, Mermaid) with zero persistent chrome.
     - L2: Reading View click-to-sort headers & subtle hover-only `⤢` / `TSV` pill (top-right hotzone, zero footprint at rest).
     - L3: Plugin Settings tab & Command Palette actions (`切换本机墨水屏高对比模式`, `刷新当前视图排版`).
  4. **Eliminate Box-in-Box**: Do NOT wrap Obsidian prose tables in heavy decorative cards with drop shadows; inherit Obsidian's clean `1px` grid rhythm.
  5. **Preference / Device Isolation**: Strictly split synced vault preferences (`data.json`) from device-local screen overrides (`localStorage`), validating malformed stored JSON safely on load.
  6. **Visual Restraint & Theme Cohesion**: Scrollbars must blend seamlessly in both Light and Dark themes (`app.css:48–198` dual pattern: `scrollbar-width: thin` + `@supports not (scrollbar-color: auto)` `6px` rounded `::-webkit-scrollbar`).
- **Heading Rhythm Extracted from `app.css:2576–2610`**:
  - `h1`–`h4`: `margin-top: 1.7em; margin-bottom: 0.55em;` (top-loose, bottom-tight proximity grouping), `line-height: 1.3; letter-spacing: -0.015em; scroll-margin-top: 24px;` (in Obsidian, `.view-header` sits outside the scroll container `.markdown-preview-view`, so `24px` breathing room directly clears the top edge of the scroll viewport).
  - `h1`, `h2`: subtle `1px solid var(--background-modifier-border)` bottom rule with `padding-bottom: 0.25em` / `0.2em`; first heading at top of document resets `margin-top: 0`.

---

## 2. Obsidian Plugin API & Platform Contracts

### 2.1 Official `obsidian` npm Package TypeScript API Contract & `v1.16.x` Primary Baseline (`D-006` Amended)

Verified published `obsidian` npm registry versions (`npm view obsidian versions` / `dist-tags`): `"1.5.7"`, `"1.6.6"`, `"1.7.2"`, `"1.8.7"`, …, `"1.14.4"`, **`"1.16.0"` (`latest`)**.

#### Dual-Envelope Governance (`v1.16.x` Primary + `1.5.0+` / Chromium 85 Floor)
- **`package.json` `devDependencies`**: Pin **`"obsidian": "1.16.0"`** (matching active production runtime **Obsidian `v1.16.x`**).
- **`manifest.json`**: Keep **`"minAppVersion": "1.5.0"`** so the same zero-dependency bundle runs seamlessly on modern `v1.16.x` desktop AND older `1.5.x–1.15.x` / Android 10 Boox Nova3 Color installs.
- **Active `v1.16.x` Capabilities & Mandatory Guards**:
  - `App#loadLocalStorage` / `App#saveLocalStorage`: **Active natively on `v1.16.x`** (added in `1.8.7`); still wrapped in `DeviceStorageAdapter` with `typeof compatApp.loadLocalStorage === "function"` + vault-scoped `window.localStorage` fallback (`${appId || vault.getName()}:readable-md:device-profile`) for backward safety down to `1.5.0`.
  - `DeferredView` (`WorkspaceLeaf#isDeferred`, added in `1.7.2`): **Active natively on `v1.16.x`**! Always narrow `workspace.iterateAllLeaves` with `leaf.view instanceof MarkdownView` (never unsafe string-type cast!) and bind observers reactively on `active-leaf-change` + `layout-change`.
  - Obsidian Core Bases (`.bases-view` / `.bases-table-view`, added in `1.9+`): **Active natively on `v1.16.x`**! Hard-exclude `.bases-view, .bases-table-view` from all table sizing/breakout pipelines.

All core APIs below are verified against `obsidian@1.16.0` (`obsidianmd/obsidian-api`) and `docs.obsidian.md`:

| Symbol | Exact Signature / Key Members | Availability & Usage Notes |
| :--- | :--- | :--- |
| **`Plugin`** | `app: App`, `manifest: PluginManifest`, `loadData(): Promise<any>`, `saveData(data: any): Promise<void>`, `registerMarkdownPostProcessor(postProcessor: MarkdownPostProcessor, sortOrder?: number): MarkdownPostProcessor`, `addSettingTab(settingTab: PluginSettingTab): void`, `addCommand(command: Command): Command`, `registerEvent(eventRef: EventRef): void`, `registerDomEvent<K>(el, type, cb, options?)`, `register(cb: () => any): void` | Core `0.9+` (`v1.16.x` native). Always register listeners/observers via `registerEvent`, `registerDomEvent`, and `register(() => observer.disconnect())` so `onunload()` leaves **0 leaked observers, 0 body classes, 0 inline styles**. |
| **`PluginSettingTab`** | `constructor(app: App, plugin: Plugin)`, `containerEl: HTMLElement`, `display(): void`, `hide(): void` | Core `0.9+` (`v1.16.x` native). Clear `containerEl` via `containerEl.empty()` (Obsidian's built-in DOM helper — safe on Chromium 85, avoid `replaceChildren()`!). |
| **`Setting`** | `new Setting(containerEl).setName(n).setDesc(d).setHeading().addToggle(cb).addSlider(cb).addDropdown(cb).addText(cb).addButton(cb)` | `setHeading()` added in Obsidian `1.1.0` — 100% native across `1.5.0`–`1.16.x`. |
| **`Modal`** | `constructor(app: App)`, `open(): void`, `close(): void`, `onOpen(): void`, `onClose(): void`, `modalEl: HTMLElement`, `contentEl: HTMLElement`, `titleEl: HTMLElement`, `containerEl: HTMLElement` | Core `0.9+`. For T6 `94vw × 90vh` table modal (with `D-007` 4K anti-overstretch shrink-wrap `clamp(640px, W_ideal + 48px, 94vw)`) and M1 Mermaid zoom modal, add `.rmd-fullscreen-modal` on `this.modalEl` so Obsidian's native `Esc` handling, backdrop click-to-close, focus trapping, and `--layer-modal: 50` z-index work automatically. |
| **`MarkdownPostProcessorContext`** | `docId: string`, `sourcePath: string`, `frontmatter: any \| null \| undefined`, `addChild(child: MarkdownRenderChild): void`, `getSectionInfo(el: HTMLElement): MarkdownSectionInformation \| null` | Core `0.9+`. Use `ctx.addChild(new TableLifecycleChild(...))` to tie per-table scroll listeners / hover handlers cleanly to Obsidian's section lifecycle so virtualized unmounts never leak listeners! |
| **`MarkdownView` & `WorkspaceLeaf`** | `MarkdownView`: `getMode(): "source" \| "preview"`, `containerEl: HTMLElement`, `contentEl: HTMLElement`, `file: TFile \| null`, `previewMode: MarkdownPreviewView`, `editor: Editor`. `WorkspaceLeaf`: `view: View`, `isDeferred: boolean` (`1.7.2+`). | **CRITICAL on `v1.16.x`**: Background tabs are `DeferredView` placeholders until shown! When calling `workspace.iterateAllLeaves(leaf => ...)`, **ALWAYS** narrow with `if (leaf.view instanceof MarkdownView)` — safely skips `DeferredView` on `1.7.2–1.16.x` AND works identically on `1.5.x–1.6.x`. |
| **`App.loadLocalStorage` & `App.saveLocalStorage`** | `loadLocalStorage(key: string): any \| null` <br> `saveLocalStorage(key: string, data: unknown \| null): void` | **Native on primary `Obsidian v1.16.x`** (added in `1.8.7`, vault-scoped via internal `appId` prefix). Wrapped in `DeviceStorageAdapter` (`ObsidianAppStorageHost`) with runtime feature-detection + `window.localStorage` fallback keyed by `${appId \|\| vault.getName() \|\| "default"}:readable-md:device-profile` for `< 1.8.7` backward safety. |
| **`cssclasses` Reading** | `app.metadataCache.getFileCache(file)?.frontmatter?.cssclasses` (and legacy `cssclass`) OR `view.containerEl.querySelector(".markdown-preview-view, .markdown-source-view")?.classList` | Native in `1.4+`–`1.16.x`. Obsidian automatically applies frontmatter `cssclasses` onto `.markdown-preview-view` (Reading View) AND `.markdown-source-view` (Live Preview). Checking `paneEl.classList.contains("rmd-no-breakout")` / `"rmd-table-full"` / `"rmd-table-nowrap"` works synchronously in both views. |

---

### 2.2 Obsidian Reading View DOM Contract

```html
<div class="workspace-leaf-content" data-type="markdown">
  <div class="view-header">...</div>                       <!-- Flex sibling ABOVE scroll pane -->
  <div class="view-content">
    <div class="markdown-reading-view">
      <div class="markdown-preview-view markdown-rendered is-readable-line-width [user-cssclasses]">
        <!-- Primary vertical scroll container; sticky top: 0 aligns flush below .view-header -->
        <div class="markdown-preview-sizer markdown-preview-section">
          <!-- Optional inline title & Properties (M5) -->
          <div class="mod-header">
            <div class="inline-title">...</div>
            <div class="metadata-container [is-collapsed]">
              <div class="metadata-properties-heading [is-collapsed]">
                <div class="collapse-icon">...</div>
                <span class="metadata-properties-heading-title">Properties</span>
              </div>
              <div class="metadata-content">
                <div class="metadata-properties">
                  <div class="metadata-property" data-property-key="tags">
                    <div class="metadata-property-key">...</div>
                    <div class="metadata-property-value">...</div>
                  </div>
                </div>
                <div class="metadata-add-button">...</div>
              </div>
            </div>
          </div>

          <!-- Top-level Markdown table section -->
          <div class="el-table">
            <table>
              <thead><tr><th align="left">...</th><th style="text-align: right">...</th></tr></thead>
              <tbody><tr><td>...</td><td>...</td></tr></tbody>
            </table>
          </div>

          <!-- Top-level Mermaid diagram section (M1) -->
          <div class="el-pre"> <!-- or div directly containing .block-language-mermaid -->
            <div class="block-language-mermaid">
              <div class="mermaid">
                <svg id="mermaid-..." viewBox="0 0 1200 420">...</svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
```

#### Reading View Context Isolation & Exclusion Selectors

| Context | DOM Selector (`table.closest(...)`) | Smart Sizing (T1/T4) | Breakout (T2) | Sticky / Hover (T3/T6) |
| :--- | :--- | :---: | :---: | :---: |
| **Top-level Prose Table** | `.markdown-preview-sizer > div.el-table > table` | Yes | Yes | Yes |
| **Nested Callout / Quote / List** | `.callout, blockquote, li` | Yes (prevents 1-char vertical CJK collapse) | **NO** (locked to parent width) | No 2D breakout; simple horizontal scroll if overflowing |
| **Embed / Hover / Canvas** | `.markdown-embed, .hover-popover, .canvas-node` | Yes | **NO** | **NO** |
| **Dataview Table** | `table.dataview.table-view-table`, `.block-language-dataview` | **Opt-in only** (`settings.includeDataviewTables`, default `false`) | Opt-in only (top-level) | Skip T6 sort (Dataview owns sort/queries) |
| **Obsidian Bases (v1.9+)** | `.bases-view, .bases-table-view` | **NEVER** (virtualized non-`<table>` grid) | **NEVER** | **NEVER** |
| **Print / PDF Export** | `.print` (or `@media print`) | Yes (`<colgroup>` proportional weights improve PDF too!) | **NEVER** (`width: 100%; margin-inline: 0`) | **NEVER** (static `thead { display: table-header-group }`) |

---

### 2.3 Obsidian Live Preview (CM6, `1.5.0`–`v1.16.x`) DOM Contract

> **`v1.16.x` Continuity Note**: The interactive CM6 Table Editor introduced in Obsidian `1.5.0` and refined across `1.6.x–1.16.x` preserves the `.cm-embed-block.markdown-rendered.cm-table-widget` -> `.table-wrapper` -> `table.table-editor` + `.table-cell-wrapper` + `.table-col-btn`/`.table-row-btn`/drag-handle DOM hierarchy and `.metadata-container` Properties DOM. On `v1.9+`–`v1.16.x`, native Bases views (`.bases-view` / `.bases-table-view`) coexist alongside Markdown tables and MUST remain untouched.

```html
<div class="workspace-leaf-content" data-type="markdown">
  <div class="view-header">...</div>
  <div class="view-content">
    <div class="markdown-source-view mod-cm6 is-live-preview is-readable-line-width [user-cssclasses]">
      <div class="cm-editor">
        <div class="cm-scroller">                           <!-- Primary scroll container; NEVER add container-type! -->
          <div class="cm-sizer">
            <div class="cm-gutters">...</div>               <!-- Optional line numbers & fold gutters; measure R_gutters -->
            <div class="cm-contentContainer">
              <div class="cm-content">
                <!-- Native 1.5+ Interactive Table Widget -->
                <div class="cm-embed-block markdown-rendered cm-table-widget" contenteditable="false">
                  <div class="table-wrapper">
                    <table class="table-editor">
                      <thead>
                        <tr>
                          <th>
                            <div class="table-cell-wrapper">
                              <!-- Nested .cm-editor mounted inside active/rendered cell -->
                            </div>
                          </th>
                        </tr>
                      </thead>
                      <tbody>...</tbody>
                    </table>
                  </div>
                  <!-- Native interactive controls positioned relative to .cm-table-widget / .table-wrapper -->
                  <div class="table-col-btn">...</div>
                  <div class="table-row-btn">...</div>
                  <div class="table-col-drag-handle">...</div>
                  <div class="table-row-drag-handle">...</div>
                </div>

                <!-- Native Mermaid Preview Widget (M1) -->
                <div class="cm-embed-block cm-codeblock">
                  <div class="cm-preview-code-block markdown-rendered" data-language="mermaid">
                    <div class="block-language-mermaid">
                      <div class="mermaid"><svg>...</svg></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
```

#### Non-Negotiable Live Preview Safety Rules (Redline R3)
1. **Zero DOM tree mutations inside `.cm-table-widget`**: NEVER inject `<colgroup>`, NEVER wrap `table.table-editor` in a new `<div>`, NEVER touch children of `.table-cell-wrapper` (CM6 maintains an internal editor/DOM mapping per cell).
2. **Column widths applied strictly as inline styles on first-row cells + `table.style.minWidth`**: Write `cell.style.width = "${pct}%"` and `cell.style.minWidth = "${minPx}px"` on `firstRow.cells[c]` plus `table.style.minWidth = "${tableMinPx}px"`, and apply tier classes (`rmd-col-compact`, `rmd-col-short`, `rmd-col-numeric`, `rmd-wrap-th`) on `th`/`td` elements (never on `.cm-editor` or `.cm-line` inside `.table-cell-wrapper`).
3. **Breakout applied directly on `.cm-embed-block.cm-table-widget`**: Setting `--rmd-breakout-width` / `width` / `margin-left` on `.cm-embed-block.cm-table-widget` moves `.table-wrapper`, `table.table-editor`, `.table-col-btn`, `.table-row-btn`, and drag handles in 100% geometric lockstep.
4. **`:focus-within` Freeze Lock**: Before measuring or writing ANY style to a `.cm-table-widget`, check `if (widget.matches(":focus-within")) return;`. Register a single `focusout` listener on `.cm-content` that checks `requestAnimationFrame(() => { if (!widget.matches(":focus-within")) refreshWidget(widget); })` (handles tabbing between cells inside the same table without flashing!).
5. **Preserve Obsidian CSS Variable Compatibility**: When `.rmd-sized` is active on a table, explicitly override Obsidian's `--table-column-max-width: none;` and `--table-column-min-width: 0;` scoped only to `.rmd-sized` so theme max-width caps don't clamp our Tier 4 columns.

---

### 2.4 Obsidian Native CSS Custom Properties & Z-Index Layer Hierarchy

Verified against `docs.obsidian.md` (CSS Variables Reference):

| Category | Obsidian Native CSS Variable | Purpose & Plugin Usage |
| :--- | :--- | :--- |
| **Layout** | `--file-line-width` | Default readable prose width (`700px` default). Never hardcode `700px`; measure live `sizer.getBoundingClientRect().width`. |
| **Surfaces** | `--background-primary`, `--background-secondary`, `--background-modifier-hover`, `--background-modifier-border` | Light/Dark surface fills, hover row tint, sticky header opaque backing, borders. |
| **Typography** | `--text-normal`, `--text-muted`, `--text-faint`, `--interactive-accent`, `--font-monospace`, `--font-text` | Text contrast hierarchy, sort indicators, hover pill icons, focus outlines. |
| **Tables** | `--table-background`, `--table-border-width`, `--table-border-color`, `--table-header-background`, `--table-header-background-hover`, `--table-header-weight`, `--table-row-alt-background`, `--table-row-background-hover`, `--table-column-min-width`, `--table-column-max-width`, `--table-line-height`, `--table-text-size` | All Light/Dark table surfaces inherit these native variables first (with safe fallbacks for Playwright harness / bare themes). |
| **Scrollbars** | `--scrollbar-bg`, `--scrollbar-thumb-bg`, `--scrollbar-active-thumb-bg` | M6 thin rounded scrollbar theming (Light/Dark auto-sync without `light-dark()`). |
| **Z-Index Layers** | `--layer-cover: 5`, `--layer-sidedock: 10`, `--layer-popover: 30`, `--layer-modal: 50`, `--layer-notice: 60`, `--layer-tooltip: 70` | **Mandatory Z-Index Ceiling**: Keep all in-pane table layers **strictly `< 10`** (inside `.markdown-preview-view` / `.cm-scroller`) so nothing ever eclipses Obsidian's sidedock (`10`), hover popovers (`30`), modals (`50`), notices (`60`), or tooltips (`70`)! |

#### Recommended Plugin Z-Index Ladder (Coordinate with `@ux-designer` `docs/DESIGN.md`)
- `z-index: 1` — Sticky first column body cells (`tbody td.rmd-sticky-col`)
- `z-index: 2` — Sticky header row (`thead th`)
- `z-index: 3` — Sticky top-left corner cell intersection (`thead th.rmd-sticky-col`)
- `z-index: 4` — Overflow horizontal fade edge indicators (`::before` / `::after`, `pointer-events: none`)
- `z-index: 5` — Reading View hover micro-action pill (`⤢` + `TSV`, visible only on `:hover` / `:focus-within`)
- *(Live Preview CM6 drag handles & `+` buttons remain at their native z-index without plugin overlays since T6 is Reading-View-only!)*
- Fullscreen Table / Mermaid Modal: uses Obsidian `Modal` (`--layer-modal: 50` natively).

---

### 2.5 `@media print` & Obsidian Export to PDF Contract

Obsidian exports PDF via Electron/Chromium's `printToPDF` pipeline over `.markdown-preview-view.markdown-rendered` (and uses `.print` styling context):
1. **Post-processor scope shift**: During PDF export, `registerMarkdownPostProcessor` can be called with the entire `.markdown-preview-view` wrapper instead of individual `div.el-table` chunks. Our Reading View pipeline MUST iterate all `el.querySelectorAll("table")`, stamp `data-rmd-processed="1"` for idempotency, and immediately skip breakout layout if `Boolean(el.closest(".print"))`.
2. **Dual Print CSS Reset** (apply identically to BOTH `@media print` AND `.print`):
   - Reset breakout host: `width: 100% !important; max-width: 100% !important; margin-left: 0 !important; margin-right: 0 !important;`
   - Reset table min-width & scroll containers: `min-width: 0 !important; max-height: none !important; overflow: visible !important;`
   - Disable `position: sticky` on `thead th` and `td.rmd-sticky-col` (`position: static !important;`), and enable `thead { display: table-header-group; }` + `tr { break-inside: avoid; page-break-inside: avoid; }` so multi-page PDF tables repeat headers cleanly without slicing rows mid-line.
   - Hide T5 overflow shadows and T6 hover pills (`display: none !important;`).
   - Keep `<colgroup>` percentage widths intact (`table-layout: auto; width: 100%`) so proportional CJK column ratios still improve PDF legibility!

---

## 3. ES2018 & Android 10 WebView (`Chromium 85.0.4178.0`) Compatibility Matrix

### 3.1 Obsidian Platform Engine Matrix

| Platform / Version | Underlying Engine | Chromium Version | Key Capabilities & Limits |
| :--- | :--- | :---: | :--- |
| **Onyx Boox Nova3 Color (Android 10)** | Android System WebView / NeoBrowser | **`85.0.4178.0`** | **Hard Floor**: Pre-branch M85! Crashes on `??=`, `??`, `?.`, `#private`; lacks `replaceChildren`, `.at()`, `Object.hasOwn`, `replaceAll`, `@layer`, `:has()`, `:is()`, `light-dark()`, `inset:`, `overflow-x: clip`, `scrollbar-width`. |
| **Obsidian Desktop `1.5.x–1.6.x`** | Electron `25–30` | `114–124` | Backward-compat baseline: CM6 Table Editor, `.metadata-container`; lacks `app.saveLocalStorage` (`1.8.7`), `DeferredView` (`1.7.2`), `text-autospace` (`Chr 140`). |
| **Obsidian Desktop `1.7.x–1.9.x`** | Electron `31–37` | `126–138` | Adds `DeferredView` (`1.7.2`), `app.saveLocalStorage` (`1.8.7`), Bases (`.bases-view`, `1.9`), `text-wrap: pretty`, `scrollbar-width`; lacks `text-autospace`. |
| **Obsidian Desktop `v1.16.x` (`PRIMARY ACTIVE BASELINE · D-006 / D-007`)** | **Modern Electron (`38+`)** | **`140+`** | **Primary Desktop Runtime (4K Display)**: Native `app.loadLocalStorage`/`saveLocalStorage`, `DeferredView`, `.bases-view`, **`text-autospace: normal`**, `text-wrap: pretty`/`balance`, and `scrollbar-width: thin` all work natively. |

### 3.2 JavaScript / TypeScript Hard Compatibility Rules

- **Transpile Target**: `esbuild --target=es2018` (`tsconfig.json`: `"target": "ES2018"`, `"lib": ["ES2018", "DOM"]`).
  - Why `ES2018` instead of `chrome85`? Per `notesync` `L-050`, `esbuild --target=chrome85` leaves `??=` intact because M85 added `??=` in `85.0.4183`, causing syntax parse crashes on pre-branch `85.0.4178.0`! `ES2018` compiles down `?.`, `??`, `??=`, `||=`, `&&=`, `#private`, optional catch binding, and `Object.fromEntries`.
- **Banned Runtime APIs in `src/**`** (must be enforced by Phase 0 AST / static ratchet test!):
  - `Element.prototype.replaceChildren` (Chrome 86+) -> use `while (el.firstChild) el.removeChild(el.firstChild)` or Obsidian's `el.empty()`
  - `Array.prototype.at` / `String.prototype.at` (Chrome 92+) -> use `arr[arr.length - 1]`
  - `Object.hasOwn` (Chrome 93+) -> use `Object.prototype.hasOwnProperty.call(obj, key)`
  - `String.prototype.replaceAll` (Chrome 85.0.4183+) -> use `.replace(/.../g, ...)` or `.split(a).join(b)`
  - `el.scrollTo({ behavior: "instant" })` (Chrome 108+) -> assign `el.scrollLeft = x; el.scrollTop = y;` or `{ behavior: "auto" }`
  - `structuredClone` (Chrome 98+) -> use shallow/typed clone helpers

### 3.3 CSS Feature Support & Safe Degradation Matrix

| CSS Feature | Min Chrome | Safe on Chr 85? | Required Strategy in `styles.css` |
| :--- | :---: | :---: | :--- |
| `position: sticky` | `56` | **YES** | Safe universally; avoid `overflow-x: auto` on ancestors of sticky-to-pane headers. |
| `ResizeObserver` | `64` | **YES** | Safe universally; guard `typeof ResizeObserver !== "undefined"` for jsdom unit tests. |
| `font-variant-numeric: tabular-nums` | `52` | **YES** | Safe universally on all tables (T4). |
| `word-break: keep-all; overflow-wrap: break-word` | `44` / `23` | **YES** | Safe universally for T1 CJK columns. |
| `overflow-wrap: anywhere` | `80` | **YES** | Safe on Chr 85+ for long inline `<code>` inside tables. |
| `text-wrap: balance` (M2 headings) | `114` | Graceful ignore | Wrap in `@supports (text-wrap: balance) { ... }`. |
| `text-wrap: pretty` (M2 paragraphs) | `117` | Graceful ignore | Wrap in `@supports (text-wrap: pretty) { ... }`. |
| `scrollbar-width: thin` + `scrollbar-color` (M6) | `121` | Fallback needed | Use `@supports (scrollbar-width: thin)` + `@supports not (scrollbar-color: auto) { ... ::-webkit-scrollbar ... }` (exact `notesync` pattern!). |
| `text-autospace: normal` (M2 CJK spacing) | `140` | Graceful ignore | Wrap in `@supports (text-autospace: normal) { ... }`. Zero file mutation. |
| `inset:` shorthand | `87` | **NO — BANNED** | Always write explicit `top`, `right`, `bottom`, `left`. |
| `:is()` / `:where()` | `88` | **NO — BANNED** | Write explicit comma-separated selectors. |
| `overflow-x: clip` | `90` | **NO — BANNED** | Use T3 3-branch state classes (`overflow: visible` vs `overflow-x: auto` vs `overflow: auto`). |
| `@layer` | `99` | **NO — BANNED** | Keep `styles.css` completely unlayered. |
| `:has()` | `105` | **NO — BANNED** | Stamp semantic JS classes (`.rmd-table-headerless`, `.rmd-has-overflow-x`, `.rmd-compact-props`). |
| `light-dark()` | `123` | **NO — BANNED** | Derive from Obsidian `--*` tokens + `.theme-light` / `.theme-dark` / `body.rmd-eink-mode`. |

### 3.4 4K Display Ergonomics & Subpixel-Crisp Geometry Contract (`D-007`)

For the user's primary **4K desktop display** (`2560×1440 @ 1.5x` / `3840×2160`, single-pane and dual split-pane):

1. **4K Breakout Cap Range & Device Isolation**:
   - Cross-device default remains `maxBreakoutWidthPx: 1440` (`docs/01` §3.2) to avoid eye-swing fatigue on ordinary tables and laptops.
   - Settings UI supports **`960`–`3200px` + `0` ("无上限" / uncapped)** on BOTH synced `maxBreakoutWidthPx` AND device-local `deviceMaxBreakoutWidthPx` (stored in `localStorage`), letting a 4K workstation unlock `1920px` / `2400px` / uncapped breakout locally without altering tablet or E-Ink layouts via Syncthing.
2. **Integer / DPR-Crisp Symmetrical Breakout Formula**:
   - Compute single-side expansion as an **exact integer pixel** value so negative horizontal margins NEVER land on `.5px` subpixel offsets that blur `1px` table borders under `125%` / `150%` / `200%` 4K display scaling while keeping the table's center axis 100% collinear with the prose column:
     ```ts
     const maxCapHalf = maxCap > 0 ? Math.max(0, (maxCap - proseWidth) / 2) : Number.POSITIVE_INFINITY;
     const deltaMax = Math.max(0, Math.floor(Math.min(deltaLeft, deltaRight, maxCapHalf)));
     const desiredDelta = noteOverride === "table-full"
       ? deltaMax
       : Math.ceil(Math.max(0, desiredWidth - proseWidth) / 2);
     const deltaPx = Math.max(0, Math.min(deltaMax, desiredDelta));
     const targetWidthPx = Math.round(proseWidth) + 2 * deltaPx;
     const marginLeftPx = -deltaPx;
     ```
3. **4K Fullscreen Modal Anti-Overstretch (`L-045` Shrink-Wrap Discipline)**:
   - On `2560px–3840px` viewports, an unconditional `width: 94vw` modal spans up to `3600px`, stretching 4–6 column tables into awkward empty chasms.
   - Modal container uses `max-width: 94vw; max-height: 90vh;` while dynamically sizing its preferred width to the table's actual demand:
     `modalTargetWidth = Math.min(Math.floor(viewportWidth * 0.94), Math.max(640, Math.min(tableIdealWidth + 64, Math.floor(viewportWidth * 0.94))))` — so medium tables stay crisp & scannable at their natural ideal width (`~960–1600px`) centered on 4K, while genuine 12+ column mega-matrices expand seamlessly up to `94vw`.
4. **4K Playwright Visual Gate**:
   - MISSION II Playwright verification MUST include both **4K Single-Pane Wide Canvas** (`2560×1440 @ 1.5x` / `3840×2160`) and **4K Dual Split-Pane** profiles verifying crisp integer margins, `1440px` vs `2400px` / uncapped local override, collinearity (`|tableCenter - proseCenter| <= 1px`), and anti-overstretch modal proportions.

---

## 4. Risk & Pitfall Pre-Mortem Matrix (15 Concrete Technical Traps)

| ID | Risk / Trap | Failure Mechanism | Mandatory Concrete Mitigation | Verification Gate |
| :-: | :--- | :--- | :--- | :--- |
| **P-01** | **CM6 Live Preview DOM Desync & Mutation Infinite Loop** | Injecting `<colgroup>` or wrapping `table.table-editor` breaks CM6 cell mapping; observing `attributes: true` triggers infinite loops with our own style writes. | Zero DOM wrapping & zero `<colgroup>` in LP; write `width`/`minWidth` only to first-row cells; `MutationObserver` watches `childList: true, subtree: true` only; guard with `isApplying` WeakSet + content/geometry fingerprint + `:focus-within` freeze lock + rAF `focusout` refresh. | `live-preview-safety.test.ts` + Playwright LP focus/edit test. |
| **P-02** | **`ResizeObserver` Layout Feedback Loop** | Writing breakout `width` / `margin-left` onto a child that causes the observed scroll pane to toggle a vertical scrollbar changes `paneWidth` by `12–15px`, triggering endless oscillation or `ResizeObserver loop completed` console warnings. | Observe ONLY the stable leaf scroll container (`.markdown-preview-view` / `.cm-scroller`), batch all DOM reads then writes inside a single `requestAnimationFrame`, and apply a `>= 2px` width hysteresis threshold before re-applying breakout styles. | `breakout.test.ts` + Playwright 0 console errors during resize. |
| **P-03** | **`overflow-x: auto` Silently Breaking `position: sticky`** | Per CSS Overflow L3, setting `overflow-x: auto` forces computed `overflow-y: auto`, trapping `thead th { position: sticky; top: 0 }` inside the wrapper instead of sticking to `.markdown-preview-view` (and `overflow-x: clip` fails on Chr 85). | Strict 3-branch split (`T3`): ① tables fitting within breakout (`totalMinPx <= targetWidth`) get `.rmd-scroll-none` (`overflow: visible`) -> native sticky `th` against `.markdown-preview-view`; ② overflowing `< 18` rows get `.rmd-scroll-x` (`overflow-x: auto`, no sticky `th` trap); ③ overflowing `>= 18` rows get `.rmd-scroll-2d` (`max-height: 75vh; overflow: auto`) -> sticky `th` + sticky 1st col simultaneously. | Playwright scroll assertion (`th.getBoundingClientRect().top`) on fit & 2D tables. |
| **P-04** | **`border-collapse: collapse` Dropping Sticky Borders** | Chromium drops bottom/right gridlines on `position: sticky` `th` and sticky first-column `td` when `border-collapse: collapse` is active; relying on `box-shadow` fails in E-Ink (`box-shadow: none !important`). | Apply `border-collapse: separate; border-spacing: 0;` on `.rmd-scroll-none` / `.rmd-scroll-2d` sticky tables with explicit single-edge cell borders (avoid double inner borders via `border-right` + `border-bottom` + top/left outer border on table). | Playwright dense crop visual check on sticky header & top-left corner cell in Light/Dark/E-Ink. |
| **P-05** | **KaTeX `.katex-mathml` & Live Preview `.cm-formatting` Width Inflation** | Reading `cell.textContent` counts both `.katex-html` and hidden MathML source inside `.katex-mathml` (2–3× width inflation), plus hidden `.cm-formatting` syntax markers, while `<img>` reports `0` characters. | Tree-walker skips `.katex-mathml`, `.cm-formatting`, `[aria-hidden="true"]`, `[hidden]`, and `display: none`; converts `.katex-html` via `offsetWidth / 8.2` (fallback visible text `× 1.15`) and `<img>`/`<svg>` via `width / 8.2`. | `sizer.test.ts` KaTeX + inline image + Wikilink alias cases. |
| **P-06** | **Chromium 85 (`85.0.4178.0`) Parse/CSS Silent Failures** | Any `??=`, `?.`, `#private`, `replaceChildren`, `.at()`, `Object.hasOwn`, `replaceAll`, `@layer`, `:has()`, `:is()`, `light-dark()`, `inset:`, or `overflow-x: clip` crashes or silently drops styles on Boox Nova3 Color. | `esbuild --target=es2018` + automated Phase 0 static AST check (`acorn` `ecmaVersion: 2018` on built `main.js`) + regex/AST banlist test on `src/**` & `styles.css`. | Vitest `compat-ratchet.test.ts` on built `main.js` & `styles.css`. |
| **P-07** | **`app.saveLocalStorage` Compatibility (`v1.16.x` Native + `< 1.8.7` Fallback)** | Direct `app.saveLocalStorage(...)` works natively on `v1.16.x` (`1.8.7+`) but throws `TypeError` on older `1.5.x–1.8.6` installs; fallback `window.localStorage` only stores strings whereas Obsidian's API accepts/returns objects. | `DeviceStorageAdapter` feature-detects `typeof compatApp.loadLocalStorage === "function" && typeof compatApp.saveLocalStorage === "function"`, using Obsidian's vault-scoped API on `v1.16.x` and falling back to `window.localStorage` keyed by `${appId \|\| vault.getName()}:readable-md:device-profile` on `< 1.8.7`, parsing both object & JSON string defensively. | `storage.test.ts` testing native `v1.16.x` path, legacy `1.5–1.6` fallback (`loadLocalStorage === undefined`), malformed JSON, and zero `data.json` writes. |
| **P-08** | **Obsidian `v1.16.x` (`1.7.2+`) `DeferredView` Crash** | Background tabs on `v1.16.x` hold `DeferredView` placeholders; calling `workspace.iterateAllLeaves` and casting `leaf.view as MarkdownView` based on `getViewType() === "markdown"` crashes at runtime. | Exclusively narrow with `leaf.view instanceof MarkdownView` (100% safe on `v1.16.x` deferred tabs AND older `1.5.x–1.6.x` eager tabs) and bind observers reactively via `active-leaf-change` + `layout-change`. | Unit test with mock `DeferredView` placeholder leaf alongside active `MarkdownView`. |
| **P-09** | **Dataview Async Rendering & Obsidian 1.9 Bases Interference** | Dataview populates `table.dataview.table-view-table` asynchronously after `registerMarkdownPostProcessor` returns; Obsidian Bases renders virtualized non-table grids inside `.bases-view`. | Hard-exclude `.bases-view, .bases-table-view` always; exclude `.dataview.table-view-table` by default; when `includeDataviewTables: true`, observe `.block-language-dataview` child insertion via scoped one-shot observer while keeping T6 sort disabled on Dataview tables. | `reading-pipeline.test.ts` Dataview/Bases guard tests. |
| **P-10** | **PDF Export Breakout Clipping & Full-Doc Post-Processor Scope** | Breakout negative margins slice table columns off A4 PDF edges; `registerMarkdownPostProcessor` may receive entire `.markdown-preview-view` during Export to PDF. | Idempotent multi-table loop in post-processor, skip breakout when `el.closest(".print")`, and enforce `!important` `100%` width + `margin-inline: 0` + static header reset under both `@media print` and `.print`. | Playwright `page.emulateMedia({ media: "print" })` visual & bounding-box test. |
| **P-11** | **Numeric Auto-Align False Positives & Explicit Alignment Override** | Bare semver `1.13.0`, dot dates `2026.12.26`, or IPv4 `127.0.0.1` falsely right-align; or plugin overrides explicit Markdown `:---:` / `---:` alignment. | Check both `cell.getAttribute("align")` and `cell.style.textAlign` before auto-aligning; tighten numeric regex to single optional decimal point (`(?:\.\d+)?`) so multi-dot tokens stay left-aligned + `tabular-nums`. | `sizer.test.ts` numeric matrix (currency, `%`, `ms`, `±`, semver, ISO date, IPv4, explicit center). |
| **P-12** | **T5 Fade Shadows & T6 Hover Pill Scrolling Away / Text Collision** | Placing T5 edge shadows or T6 top-right `⤢`/`TSV` pill inside the horizontally scrolling div causes them to scroll out of view; placing the pill directly over the top-right `<th>` obscures short header text. | Anchor T5 `::before`/`::after` shadows and T6 `.rmd-hover-actions` onto the **non-scrolling outer `.rmd-table-host`** (`position: relative`), pin pill to top-right floating just above the header border (`top: -12px; right: 6px` or subtle inset chip with opaque pill backing + hover opacity `0 -> 1`), strictly `z-index: 5 < --layer-sidedock: 10`. | Playwright dense crop zoom check of top-right corner at rest (`opacity: 0`) & on hover. |
| **P-13** | **`100vw` Sidebar Overlap & `.cm-scroller` Containment Breakage** | Using `calc(50% - 50vw)` pushes tables under left/right sidebars or split panes; setting `container-type: inline-size` on `.cm-scroller` breaks CM6 fixed-position link autocomplete popups. | Compute exact pane geometry in JS from `paneEl.getBoundingClientRect()` & `proseEl.getBoundingClientRect()` minus `28px` edge gutter and `.cm-gutters` right edge (`+16px`), enforcing strict center-axis symmetry `Δ_max = min(Δ_left, Δ_right, (W_cap - W_prose)/2)`. Zero `100vw`, zero `container-type`. | `breakout.test.ts` (split pane, gutter offset, wide 4K cap, Readable Line Length OFF) + Playwright overflow `scrollWidth <= clientWidth` check. |
| **P-14** | **Single-Column Mobile Overflow & Headerless Border Regression** | 1-col prose tables with `minPx = 260..360+` or missing `<= 360px` cap trigger horizontal scroll on 390px mobile; headerless tables lose top borders when `<colgroup>` is first child without `:has()`. | Preserve `notesync` 1-col cap `Math.min(totalMinPx, 360)` (and `min-width: min(var(--rmd-table-min-w), 100%)` for 1-col tables), and stamp `.rmd-table-headerless` via JS for Chr-85-safe top-border CSS. | `sizer.test.ts` + Playwright 390px mobile viewport test. |
| **P-15** | **4K Subpixel Border Blur & Fullscreen Modal Chasm (`D-007`)** | Fractional `.5px` negative margins blur `1px` borders under `125%`/`150%`/`200%` 4K DPR scaling; unconditionally opening a `94vw` (`3600px`) modal stretches 5-col tables into giant empty gaps. | Floor single-side expansion to integer `deltaPx = Math.floor(...)` with `targetWidthPx = proseWidthPx + 2 * deltaPx` & `marginLeftPx = -deltaPx`; shrink-wrap fullscreen modal width to `clamp(640px, W_ideal + 64px, 94vw)` so only genuine mega-tables use full `94vw`. | `breakout.test.ts` integer `deltaPx` collinearity tests + Playwright 4K (`2560×1440@1.5x` / `3840×2160`) single & split-pane visual gates. |

---

## 5. Concrete TypeScript Module Boundaries & Shared Interface Contract (`src/types.ts`)

To allow MISSION II workers (Core Engine vs. Pipelines/UI vs. Styles vs. Tests) to work in parallel with **zero merge conflicts**, Phase 0 locks `src/types.ts` and strict file ownership boundaries upfront.

### 5.1 Module Ownership & Dependency Graph (Zero Cycles)

```text
src/types.ts                   <-- Shared immutable contracts (Phase 0, zero runtime deps)
├── src/storage/               <-- Core/Backend Worker
│   ├── settings-schema.ts     <-- Default settings + validation/migration (pure TS)
│   └── device-storage.ts      <-- DeviceStorageAdapter (Obsidian 1.7+/1.8+ + localStorage fallback)
├── src/table/
│   ├── sizer.ts               <-- Core/Backend Worker: Pure SmartTableSizer (NO obsidian import!)
│   ├── breakout-math.ts       <-- Core/Backend Worker: Pure 3-zone geometry math (NO obsidian import!)
│   ├── breakout.ts            <-- Frontend/Pipeline Worker: Leaf ResizeObserver manager + DOM application
│   ├── freeze-scroll.ts       <-- Frontend/Pipeline Worker: T3 3-branch sticky/2D freeze + T5 scroll shadows
│   ├── reading-pipeline.ts    <-- Frontend/Pipeline Worker: MarkdownPostProcessor + T6 sort/modal/TSV
│   └── live-preview-pipeline.ts <-- Frontend/Pipeline Worker: CM6 MutationObserver + :focus-within lock
├── src/prose/
│   ├── wide-media.ts          <-- Frontend/Pipeline Worker: M1 Mermaid/SVG & wide code breakout + zoom modal
│   ├── properties-compact.ts  <-- Frontend/Pipeline Worker: M5 Properties progressive collapse
│   └── readability-flags.ts   <-- Frontend/Pipeline Worker: M2/M3/M4/M6 body classes & E-Ink auto-detect
├── src/settings.ts            <-- Frontend/UI Worker: PluginSettingTab (Synced vs Device-Local split)
├── src/main.ts                <-- Integration Entrypoint: Plugin lifecycle & command wiring
└── styles/styles.css          <-- Frontend/UI Worker: Unlayered Chr-85-safe CSS (copied/bundled to root styles.css)
```

> **Key Architectural Split**: Splitting pure geometry (`src/table/breakout-math.ts`) from DOM `ResizeObserver` orchestration (`src/table/breakout.ts`) lets `sizer.ts`, `breakout-math.ts`, `settings-schema.ts`, and `device-storage.ts` have **zero `obsidian` imports** and run in pure Vitest in milliseconds!

### 5.2 Shared Contract Specification (`src/types.ts`)

```ts
export type StickyHeaderMode = "off" | "smart" | "always";
export type EinkMode = "auto" | "on" | "off";
export type DeviceBreakoutOverride = "inherit" | "force-off" | "force-on";
export type ColumnTier = 1 | 2 | 3 | 4;
export type CellWrapClass = "" | "rmd-col-compact" | "rmd-col-short";
export type ScrollBranchMode = "none" | "scroll-x" | "scroll-2d";
export type PipelineMode = "reading" | "live-preview";
export type SortDirection = "none" | "asc" | "desc";

/** Cross-device synced configuration stored in .obsidian/plugins/readable-md/data.json (18 keys + version) */
export interface ReadableMdSettings {
  version: number;
  enableSmartTableSizing: boolean;
  enableNumericAutoAlign: boolean;
  enableWideTableBreakout: boolean;
  maxBreakoutWidthPx: number;
  paneEdgeGutterPx: number;
  stickyHeaderMode: StickyHeaderMode;
  tallMatrixRowThreshold: number;
  stickyFirstColumnOnOverflow: boolean;
  enableOverflowShadows: boolean;
  includeDataviewTables: boolean;
  enableReadingViewSort: boolean;
  enableTableFullscreenModal: boolean;
  enableWideMermaidBreakout: boolean;
  enableWideCodeBreakout: boolean;
  enableCjkAutospaceAndWrap: boolean;
  enableHeadingRhythm: boolean;
  compactPropertiesThreshold: number;
  enableThinScrollbars: boolean;
}

/** Device-local screen profile stored strictly in vault localStorage (NEVER written to data.json) */
export interface DeviceProfile {
  einkHighContrastMode: EinkMode;
  deviceBreakoutOverride: DeviceBreakoutOverride;
  deviceMaxBreakoutWidthPx: number | null;
}

/** Merged runtime configuration passed to engines */
export interface EffectiveConfig {
  settings: ReadableMdSettings;
  device: DeviceProfile;
  /** Resolved boolean after evaluating device.einkHighContrastMode ("auto" heuristics vs "on"/"off") */
  einkActive: boolean;
  /** Resolved breakout enabled state after deviceBreakoutOverride */
  breakoutEnabled: boolean;
  /** Resolved max breakout cap (0 or Infinity treated as uncapped) */
  effectiveMaxBreakoutWidthPx: number;
}

export interface ColumnSpec {
  index: number;
  tier: ColumnTier;
  headerUnits: number;
  p85Units: number;
  maxUnits: number;
  minPx: number;
  weight: number;
  widthPct: number;
  cellClass: CellWrapClass;
  wrapHeader: boolean;
  isNumeric: boolean;
  hasExplicitAlign: boolean;
  hasLongUnbrokenToken: boolean;
}

export interface TableSizingResult {
  colCount: number;
  bodyRowCount: number;
  hasHeader: boolean;
  hasSpan: boolean;
  colSpecs: ColumnSpec[];
  totalMinPx: number;
  totalIdealPx: number;
  /** Enforces <= 360px cap when colCount === 1 (notesync parity) */
  tableMinWidthPx: number;
  /** Fallback min-widths for spanned tables where colgroup is skipped */
  spannedHeaderFloors: Array<{ minPx: number; wrapHeader: boolean }>;
}

export interface PaneGeometry {
  paneLeft: number;
  paneRight: number;
  proseLeft: number;
  proseRight: number;
  /** Right edge of .cm-gutters if visible in Live Preview, else null */
  gutterRight: number | null;
  edgeGutterPx: number;
  maxBreakoutWidthPx: number;
  /** Optional frontmatter cssclasses override */
  noteOverride: "none" | "no-breakout" | "table-full";
}

export interface BreakoutDecision {
  shouldBreakout: boolean;
  proseWidthPx: number;
  availableWidthPx: number;
  /** Integer single-side symmetric expansion in px (>= 0, D-007 4K crispness) */
  deltaPx: number;
  targetWidthPx: number;
  /** Exact integer symmetrical negative left margin (-deltaPx <= 0) keeping table axis collinear with prose axis */
  marginLeftPx: number;
  isOverflowingX: boolean;
  scrollBranch: ScrollBranchMode;
}

export interface TableSortState {
  columnIndex: number;
  direction: SortDirection;
  /** Original tbody row order preserved purely in memory for 3-click reset */
  originalOrder: HTMLTableRowElement[];
}

export interface DeviceStorageAdapter {
  load(): DeviceProfile;
  save(profile: DeviceProfile): void;
  clear(): void;
  readonly storageBackend: "obsidian-app-localstorage" | "window-localstorage-fallback" | "memory-fallback";
}

/** Narrow runtime-compat shape for Obsidian v1.6.x (fallback) through v1.8.7+ (native vault localStorage) */
export interface ObsidianAppStorageHost {
  appId?: string;
  vault?: { getName?: () => string };
  loadLocalStorage?(key: string): unknown;
  saveLocalStorage?(key: string, data: unknown | null): void;
}
```

---

## 6. Reference Citations

1. **Upstream `notesync` (Read-Only Local Forensic Excavation)**:
   - `/home/springtian/code_projects/notesync/src/notesync/web/static/reader-ofm.js` (lines `797–935`: `CJK_FULLWIDTH_CHAR_RE`, `measureVisualUnits`, `hasLongUnbrokenToken`, `percentile`, `enhanceProseTables`)
   - `/home/springtian/code_projects/notesync/src/notesync/web/static/eink.css` (lines `1–894`: Chromium 85 fallback & E-Ink high-contrast rules)
   - `/home/springtian/code_projects/notesync/src/notesync/web/static/app.css` (lines `48–198`: dual scrollbar rules; lines `2566–2755`: `.prose` rhythm & `.prose-table-wrap` CSS)
   - `/home/springtian/code_projects/notesync/docs/07_reader_ux_principles_and_design_preferences.md` (UX Constitution)
   - `/home/springtian/code_projects/notesync/docs/reader_plans/DECISIONS.md` (`D-027`, `D-029`) & `LESSONS_LEARNED.md` (`L-045`–`L-051`)
   - `/home/springtian/code_projects/notesync/tests/test_reader_b3.py` (lines `2818–3133`: Node VM `enhanceProseTables` test suite)
2. **Obsidian Developer Documentation, Release Changelogs & API (`obsidianmd/obsidian-api`)**:
   - Verified `obsidian` npm registry versions via `npm view obsidian versions` / `dist-tags`: `"1.5.7"`, `"1.6.6"`, `"1.7.2"`, `"1.8.7"`, …, `"1.14.4"`, **`"1.16.0"` (`latest`, locked `devDependencies` baseline for `D-006`)**
   - `App#loadLocalStorage` / `App#saveLocalStorage` (`docs.obsidian.md`, native in `1.8.7–1.16.x`; guarded fallback for `1.5.0–1.8.6`)
   - `DeferredView` / `loadIfDeferred` migration guide (`docs.obsidian.md`, active in `1.7.2–1.16.x`)
   - `MarkdownPostProcessor` / `MarkdownPostProcessorContext` & Export to PDF behavior (`docs.obsidian.md`)
   - CSS Variables Reference (`docs.obsidian.md`: `--file-line-width`, `--table-*`, `--scrollbar-*`, `--layer-*`)
   - Obsidian 1.5+ CM6 Native Table Editor (`.cm-embed-block.cm-table-widget`, `.table-wrapper`, `table.table-editor`, `.table-cell-wrapper`, `.table-col-btn`, `.table-row-btn`, `.table-col-drag-handle`, `.table-row-drag-handle`) & Obsidian 1.9+ Bases (`.bases-view`)
3. **Browser / WebView Feature Compatibility (`MDN` & `Can I use`)**:
   - `text-autospace` (Chrome 140+), `text-wrap: pretty` (Chrome 117+), `text-wrap: balance` (Chrome 114+), `scrollbar-width` (Chrome 121+), `overflow-x: clip` (Chrome 90+), `Element.prototype.replaceChildren` (Chrome 86+), `ResizeObserver` (Chrome 64+), `position: sticky` (Chrome 56+), `font-variant-numeric: tabular-nums` (Chrome 52+).
