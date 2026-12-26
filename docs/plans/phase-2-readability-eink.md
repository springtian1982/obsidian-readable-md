# Phase 2 Implementation Plan — Global Prose Readability Suite & E-Ink LocalStorage Adaptation (`M1`–`M4`, `M6`)

> **Plan Path**: `docs/plans/phase-2-readability-eink.md`  
> **Master Index**: [docs/plans/README.md](./README.md)  
> **Depends On**: [Phase 1 — Core Smart Tables](./phase-1-core-tables.md) (`completed & committed`)  
> **Feature Coverage**: `M1` (wide Mermaid/SVG & optional wide code symmetrical breakout + click-to-zoom modal), `M2` (zero-mutation `text-autospace: normal` + `text-wrap: pretty/balance`), `M3` (`notesync` heading proximity rhythm + `scroll-margin-top: 24px`), `M4` (complete `notesync` E-Ink high-contrast profile + deterministic `detectEinkDevice()` + `localStorage`-only Syncthing isolation + Command Palette toggles), `M6` (theme-matched thin scrollbars with Chromium 85 fallback).  
> **Phase Status**: `MISSION I: APPROVED — Gate #24` | `MISSION II: COMPLETED — Gate #56`

---

## 1. Phase Goal, Scope & Positioning

Phase 2 extends the plugin beyond tables into a cohesive, opt-in Markdown publication reading suite (`M1`–`M4`, `M6`), reusing Phase 1's `BreakoutLayoutManager` for wide diagrams and hardening single-device E-Ink ergonomics (`Boox Nova3 Color` / `Chromium 85.0.4178.0`) with strict Syncthing `data.json` isolation.

### 1.1 Core / Persistence / Toolchain Scope ("Backend")
- **Wide Media Measurement & Breakout Registration**: `src/prose/wide-media.ts` (`M1` natural SVG `viewBox`/dimension measurement for top-level `.mermaid svg` and optional top-level `<pre>` wide code blocks when `enableWideCodeBreakout: true`; nested block & `.print` exclusion; direct reuse of Phase 1 `BreakoutLayoutManager` with zero duplicate `ResizeObserver`).
- **Global Body Flag Controller & Deterministic E-Ink Detection**: `src/prose/readability-flags.ts` (`M2`/`M3`/`M4`/`M6` `document.body` class orchestration, **Seam Lock #5** pure testable `detectEinkDevice(env)` heuristic, deterministic `clearAll()` on `onunload()`).
- **Command Palette & Storage Isolation Wiring**: `src/main.ts` additions registering `切换本机墨水屏高对比模式` (writes ONLY to `DeviceStorageAdapter`, leaving `data.json` byte-identical) and `刷新当前视图表格与宽图排版`.
- **Unit Test Suites**: `tests/wide-media.test.ts` and `tests/eink-isolation.test.ts`.

### 1.2 Pipelines / UI-UX / Visual Scope ("Frontend")
- **Mermaid / SVG Click-to-Zoom Modal**: `src/prose/diagram-zoom-modal.ts` (`M1` Reading View click-on-SVG lightweight pan/zoom `obsidian.Modal` with `0.5×–3.0×` wheel/button zoom, pointer drag-pan, `100%` & fit-to-window reset, single `×` + `Esc` dismissal, zero persistent badges on inline diagrams).
- **Global Prose, E-Ink & Scrollbar CSS**: `styles/styles.css` Sections 4 (Mermaid modal), 6 (`M1`, `M2` `@supports`, `M3` heading rhythm, `M6` dual `scrollbar-width: thin` + `::-webkit-scrollbar` 6px fallback), and 7 (`M4` full `notesync` `eink.css` concrete hex `#FFFFFF`/`#000000`/`#D6E8FF` grid, BOOX pastel+black Callouts, Mermaid high-contrast SVG overrides, universal zero-motion/shadow kill).
- **Phase 2 Settings Tab Controls**: `src/settings.ts` additions (`einkHighContrastMode` at top of Section 1 + live device status pill reflecting `einkActive`, plus Group 3 toggles for `M1`/`M2`/`M3`/`M6`).
- **Playwright Visual & Clipboard Gate**: `tests/visual/phase2-visual.mjs` verifying **`QC-09`** (`VP-EINK-LANDSCAPE` & `VP-EINK-PORTRAIT` dense inspection), clipboard zero-injected-space assertion under `text-autospace: normal`, Mermaid 4K/desktop symmetrical breakout & zoom modal pan/zoom/`Esc`, M3 heading rhythm, M6 Light/Dark thin scrollbars, and `compat-ratchet.test.ts` (`< 35 KB`).

---

## 2. Prerequisites, Upstream Dependencies & Inherited Lessons

### 2.1 Mandatory Inputs from Phase 0 & Phase 1
- `src/types.ts` (`EinkDetectionEnv`, `EffectiveConfig`, `DeviceProfile`, `ReadableMdSettings`), `src/constants.ts` (`EINK_UA_RE`, `NESTED_BREAKOUT_BLOCKLIST_SELECTOR`).
- `src/storage/device-storage.ts` (`DeviceStorageAdapter`) and `src/storage/settings-schema.ts` (`resolveEffectiveConfig`).
- `src/table/breakout.ts` (`BreakoutLayoutManager.registerTarget` reusable single-leaf `ResizeObserver` API).
- `src/settings.ts` Phase 1 Section 1 & Section 2 shell.

### 2.2 Inherited Pitfalls, Seam Locks & Lessons
| Ref | Pitfall / Lesson Inherited | Mandatory Phase 2 Safeguard |
| :--- | :--- | :--- |
| **Seam Lock #5 (`L-005`)** | Using `prefers-reduced-motion: reduce` alone falsely activates E-Ink monochrome mode on 4K desktops & LCD tablets with OS reduced motion enabled. | `detectEinkDevice()` MUST match explicit E-Ink vendor UA regex (`EINK_UA_RE`) OR `matchMedia("(monochrome)").matches` ONLY — NEVER `prefers-reduced-motion` alone! |
| **`L-049` (BOOX Font-Darkening)** | White text on dark colored badges becomes unreadable under BOOX NeoBrowser/WebView font-darkening; `@layer`/`:has()`/`:is()`/`light-dark()`/`inset:` fail on Chr `85.0.4178.0`. | Every E-Ink Callout, Settings scope badge, and button MUST pair a light pastel fill (`#D6E8FF`, `#D4F3DF`, `#FFE5C2`, `#FAD8D8`, `#ECDCF9`) with pure `#000000` bold text and a `2px` solid border. Zero banned CSS tokens. |
| **`P-06` & `D-006`** | `text-autospace: normal` (`Chr 140+`), `text-wrap: pretty` (`117+`), `text-wrap: balance` (`114+`), and `scrollbar-width: thin` (`121+`) work natively on Obsidian `v1.16.x`, while Chr `85` lacks them. | Wrap `M2` strictly inside `@supports` blocks; pair `M6` `@supports (scrollbar-width: thin)` with `@supports not (scrollbar-color: auto)` `6px` rounded `::-webkit-scrollbar` fallback (`notesync` `app.css` pattern). |
| **Seam Lock #1 (`L-001`)** | `DiagramZoomModal` must not overflow narrow `390px`/`768px` screens. | Reuse `.modal.rmd-fullscreen-modal` base (`width: min(94vw, max(720px, var(--rmd-modal-target-w, 94vw)))`, `height: 90vh`) with `--rmd-modal-target-w: 94vw` for wide diagrams, hiding Obsidian's duplicate `.modal-close-button`. |
| **Phase 1 Carryover** | Never mount a second `ResizeObserver` per leaf; never break out nested `.callout`/`.print` media. | Register all `M1` Mermaid & wide-code hosts onto Phase 1's existing `BreakoutLayoutManager`; skip `.print` and `NESTED_BREAKOUT_BLOCKLIST_SELECTOR`. |
| **Phase 1 `D-008` & `L-017`** | Dual-metric release payload budget (`< 92,160 B` raw UTF-8 & `< 35,840 B` Gzip L9); `esbuild` CSS minification needs `target: "chrome85"` to avoid `inset:`. | Keep Phase 2 `M4` E-Ink & `M1`–`M3`/`M6` CSS concise (`~30 KB` raw / `~18 KB` gzip headroom from Phase 1) and never remove `target: "chrome85"` on CSS transform or `target: "es2018"` on JS build. |

---

## 3. Parallel Execution Topology & File Ownership Lock Table

```mermaid
flowchart LR
    W2A_CORE["Wave 2A-1 (core-engineer)\nsrc/prose/readability-flags.ts\nsrc/prose/wide-media.ts\ntests/eink-isolation.test.ts\ntests/wide-media.test.ts"]
    W2A_UI["Wave 2A-2 (ui-engineer)\nsrc/prose/diagram-zoom-modal.ts\nstyles/styles.css (Sec 4, 6, 7)"]
    W2B_INT["Wave 2B (ui-engineer)\nsrc/settings.ts (Phase 2 controls)\nsrc/main.ts (M1-M4/M6 & commands wiring)"]
    W2C_QA["Wave 2C (qa-visual)\ntests/visual/fixtures/phase2-prose-eink.html\ntests/visual/phase2-visual.mjs\nQC-09 + Mermaid + Clipboard gate"]
    GATE["Phase 2 Gate\ntsc + build + vitest + Playwright\n+ architect review -> ops-scribe commit"]

    W2A_CORE --> W2B_INT
    W2A_UI --> W2B_INT
    W2B_INT --> W2C_QA
    W2C_QA --> GATE
```

### Exclusive File Ownership Lock Table
| Worker | Exclusive Owned Paths in Phase 2 | Must NOT Touch |
| :--- | :--- | :--- |
| **`core-engineer`** | `src/prose/readability-flags.ts`, `src/prose/wide-media.ts`, `tests/eink-isolation.test.ts`, `tests/wide-media.test.ts` | `src/prose/diagram-zoom-modal.ts`, `styles/styles.css`, `src/settings.ts`, `tests/visual/**` |
| **`ui-engineer`** | `src/prose/diagram-zoom-modal.ts`, `styles/styles.css`, `src/settings.ts`, `src/main.ts` | `src/prose/readability-flags.ts`, `src/prose/wide-media.ts`, `tests/**` |
| **`qa-visual`** | `tests/visual/fixtures/phase2-prose-eink.html`, `tests/visual/phase2-visual.mjs` | `src/**`, `styles/styles.css` |

---

## 4. Detailed Step-by-Step Engineering Specification

### 4.1 Deterministic E-Ink Detection & Body Flags (`src/prose/readability-flags.ts`)

1. **`export function detectEinkDevice(env?: EinkDetectionEnv): boolean`** (Seam Lock #5 — pure & injectable):
   - Default `env`: `{ userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "", matchMedia: typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia.bind(window) : undefined }`.
   - Step 1: If `EINK_UA_RE.test(env.userAgent)` -> return `true`.
   - Step 2: Try `env.matchMedia && env.matchMedia("(monochrome)").matches`; if `true` -> return `true`.
   - Step 3: Return `false`. *(Explicitly NEVER checks `prefers-reduced-motion`!)*
2. **`export class ReadabilityFlagsManager`**:
   - Constructor takes `targetBody: HTMLElement = document.body`.
   - `apply(config: EffectiveConfig): void`:
     - `body.classList.toggle("rmd-cjk-autospace", config.settings.enableCjkAutospaceAndWrap)`
     - `body.classList.toggle("rmd-heading-rhythm", config.settings.enableHeadingRhythm)`
     - `body.classList.toggle("rmd-eink-mode", config.einkActive)`
     - `body.classList.toggle("rmd-thin-scrollbars", config.settings.enableThinScrollbars)`
   - `clear(): void`: removes all 4 classes unconditionally (invoked in `plugin.onunload()`).

### 4.2 Wide Mermaid / SVG & Optional Code Breakout (`src/prose/wide-media.ts`)

1. **Natural SVG Width Measurement (`export function measureSvgNaturalWidth(svg: SVGSVGElement): number`)**:
   - Priority 1: Parse `viewBox` attribute (`minX minY width height`) -> finite `width > 0`.
   - Priority 2: Parse numeric `width` attribute (ignoring `%` values like `"100%"`!).
   - Priority 3: `svg.style.maxWidth` (Mermaid v10/v11 frequently writes `style="max-width: 1180px;"` while setting `width="100%"`! **Critical Mermaid real-world nuance**: parse `max-width: <N>px` cleanly!).
   - Priority 4: Fallback to `svg.getBoundingClientRect().width`.
   - Clamp reasonable ceiling (`<= 3600`) and return `Math.ceil(width)`.
2. **Wide Code Block Measurement (`export function measureWideCodeWidth(preEl: HTMLElement): number`)**:
   - Active ONLY when `config.settings.enableWideCodeBreakout === true`.
   - Skips `.block-language-mermaid`, `.block-language-dataview`, `.bases-view`, and nested containers (`NESTED_BREAKOUT_BLOCKLIST_SELECTOR`).
   - Measures `Math.ceil(preEl.scrollWidth + 24)` (`code` natural unwrapped line width + horizontal padding).
3. **Breakout Target Registration (Zero Duplicate Observers)**:
   - Reading View post-processor & Live Preview leaf scan detect top-level `.block-language-mermaid` (host element) and, if enabled, top-level `div.el-pre` (or `pre`).
   - Skip if `Boolean(hostEl.closest(NESTED_BREAKOUT_BLOCKLIST_SELECTOR))` or `Boolean(hostEl.closest(".print"))`.
   - Because Mermaid renders asynchronously in Obsidian (often 1–2 frames after post-processor runs), attach a scoped one-shot `MutationObserver` on `.block-language-mermaid` if no `<svg>` is present yet (auto-disconnecting immediately once `<svg>` mounts or on `MarkdownRenderChild.onunload()`).
   - Add `.rmd-media-host` to host element and register with Phase 1's `BreakoutLayoutManager.registerTarget(...)` passing `desiredWidthPx = naturalWidth`, `tableMinWidthPx = 0` (diagrams scale down safely instead of forcing 2D table scroll!), `isNested = false`.
   - In Reading View only, stamp `.rmd-mermaid-zoomable` on the `.mermaid svg` and bind click/keyboard (`Enter`/`Space`, `role="button"`, `tabindex="0"`, `aria-label="放大检视图表"`) to invoke the injected `onZoomSvg(svg, title)` callback (`DiagramZoomModal`).

### 4.3 Mermaid / SVG Click-to-Zoom Modal (`src/prose/diagram-zoom-modal.ts`)

- Subclasses `obsidian.Modal` (`--layer-modal: 50`).
- On `onOpen()`:
  - Adds `.rmd-fullscreen-modal` and `.rmd-mermaid-modal` to `this.modalEl`; sets `--rmd-modal-target-w: 94vw`.
  - Renders `44px` `.rmd-modal-header`:
    - Left: concise diagram title (`图表检视` or nearest preceding heading text).
    - Right: `[ − ]`, live zoom percentage readout (`100%`, `tabular-nums`), `[ + ]`, `[ 适应窗口 ]`, single `[ × ]` close button (with `Esc` hint on `>= 768px`).
  - Clones `<svg>` (`svg.cloneNode(true)`), preserves `viewBox`, removes inline `max-width` lock, mounts inside `.rmd-mermaid-stage`.
  - Interactive controls (all event listeners tracked and removed in `onClose()`):
    - Wheel zoom (`Ctrl+wheel` or wheel inside stage): clamps scale to `[0.5, 3.0]`, step `0.15`.
    - Pointer drag-pan (`pointerdown` -> `pointermove` -> `pointerup`/`pointercancel`): updates `translate(tx, ty)` + `scale(s)` on inner wrapper (NOT on modal shell!).
    - Double-click stage or click `适应窗口`: resets pan to `(0, 0)` and computes fit scale cleanly.
    - E-Ink mode (`body.rmd-eink-mode`): pure `#FFFFFF` stage canvas, `2px solid #000000` border, zero transition (`transition: none !important`).

### 4.4 Global Readability, E-Ink & Scrollbar CSS (`styles/styles.css` Sections 4, 6, 7)

All selectors strictly unlayered and Chromium-85 safe (zero `@layer`, `:has()`, `:is()`, `:where()`, `light-dark()`, `inset:`, `overflow-x: clip`, `100vw`, `container-type`):

1. **Section 6 — Prose Readability (`M1`, `M2`, `M3`, `M6`)**:
   - **`M1` Media Breakout**:
     - `.rmd-media-host.rmd-breakout-active { width: var(--rmd-breakout-width) !important; max-width: none !important; margin-left: var(--rmd-breakout-margin-left) !important; margin-right: 0 !important; box-sizing: border-box; }`
     - `.rmd-media-host.rmd-breakout-active .mermaid svg { width: 100%; max-width: none !important; height: auto; }`
     - `.rmd-mermaid-zoomable { cursor: zoom-in; }`
     - Add `.rmd-media-host` reset inside Section 8 (`@media print` and `.print`): `width: 100% !important; margin-left: 0 !important;`.
   - **`M2` CJK Autospace & Anti-Orphan (`body.rmd-cjk-autospace`)**:
     ```css
     @supports (text-autospace: normal) {
       body.rmd-cjk-autospace .markdown-preview-view p,
       body.rmd-cjk-autospace .markdown-preview-view li,
       body.rmd-cjk-autospace .markdown-preview-view td,
       body.rmd-cjk-autospace .cm-content .cm-line {
         text-autospace: normal;
       }
     }
     @supports (text-wrap: pretty) {
       body.rmd-cjk-autospace .markdown-preview-view p,
       body.rmd-cjk-autospace .markdown-preview-view li {
         text-wrap: pretty;
       }
     }
     @supports (text-wrap: balance) {
       body.rmd-cjk-autospace .markdown-preview-view h1,
       body.rmd-cjk-autospace .markdown-preview-view h2,
       body.rmd-cjk-autospace .markdown-preview-view h3 {
         text-wrap: balance;
       }
     }
     ```
   - **`M3` Heading Proximity Rhythm (`body.rmd-heading-rhythm`)**:
     - `.markdown-preview-view h1, .markdown-preview-view h2, .markdown-preview-view h3, .markdown-preview-view h4 { margin-top: 1.7em; margin-bottom: 0.55em; line-height: 1.32; letter-spacing: -0.015em; scroll-margin-top: 24px; }`
     - `.markdown-preview-view .markdown-preview-sizer > div:first-child h1, .markdown-preview-view .markdown-preview-sizer > div:first-child h2 { margin-top: 0; }`
     - `.markdown-preview-view h1 { padding-bottom: 0.25em; border-bottom: 1px solid var(--rmd-border-color); }`
     - `.markdown-preview-view h2 { padding-bottom: 0.18em; border-bottom: 1px solid var(--rmd-border-color); }`
   - **`M6` Theme-Matched Thin Scrollbars (`body.rmd-thin-scrollbars`)**:
     - Scoped to `.rmd-table-scroll`, `.rmd-modal-body`, `.markdown-preview-view pre`, `.cm-scroller pre`:
     - Modern (`Obsidian v1.16.x` / `Chr 121+`): `@supports (scrollbar-width: thin) { scrollbar-width: thin; scrollbar-color: var(--rmd-scrollbar-thumb) var(--rmd-scrollbar-track); }`
     - Legacy (`Chr 85–120` / Boox): `@supports not (scrollbar-color: auto)` -> `::-webkit-scrollbar { width: 6px; height: 6px; }`, `::-webkit-scrollbar-track { background: var(--rmd-scrollbar-track); }`, `::-webkit-scrollbar-thumb { background-color: var(--rmd-scrollbar-thumb); border-radius: 999px; border: 1px solid transparent; background-clip: padding-box; }`, `::-webkit-scrollbar-thumb:hover { background-color: var(--rmd-scrollbar-thumb-hover); }`.
2. **Section 7 — Complete E-Ink High-Contrast Profile (`body.rmd-eink-mode`)**:
   - Implements 100% of `docs/DESIGN.md` §3.1–§3.4 & `docs/02` §1.3 verbatim:
     - Motion/effect suppression on workspace & plugin descendants (`transition: none !important; animation: none !important; box-shadow: none !important; text-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; filter: none !important; scroll-behavior: auto !important;`).
     - Pure `#ffffff` canvas/td, pure `#000000` ink (`-webkit-font-smoothing: none`), `#0d5bd9` underlined links (`font-weight: 600`), `3px solid #0d5bd9` focus ring.
     - Tables: `#d6e8ff` header (`font-weight: 800`, `2px solid #000000`), `#ffffff` body (`1.5px solid #000000`), `2px solid #000000` outer border & sticky column seam, zero zebra stripes, T5 edge shadows hidden (`display: none !important`).
     - Prose: `h1` (`border-bottom: 2.5px solid #000000`), `h2` (`border-bottom: 1.5px solid #000000`), `blockquote` (`border-left: 4px solid #000000; background: #f5f5f5; color: #000000;`), inline `code` (`background: #f2f2f2; border: 1px solid #bbbbbb; color: #000000;`), fenced `pre` (`background: #f5f5f5; border: 2px solid #000000; color: #000000;`).
     - BOOX-safe Callouts (explicit `[data-callout="note"]`, `[data-callout="info"]`, `[data-callout="tip"]`, `[data-callout="success"]`, `[data-callout="warning"]`, `[data-callout="caution"]`, `[data-callout="danger"]`, `[data-callout="error"]`, `[data-callout="example"]`, `[data-callout="quote"]` using §3.4 pastel fill + `#000000` bold text + `2px` saturated border).
     - Mermaid SVG concrete hex overrides (`background: #ffffff`, `border: 2px solid #000000`, SVG text/stroke `#000000`, node fill `#ffffff` / `#d6e8ff`).

### 4.5 Command Palette & Phase 2 Settings Wiring (`src/main.ts`, `src/settings.ts`)

- **`src/main.ts` Commands**:
  1. `id: "toggle-eink-high-contrast"`, `name: "切换本机墨水屏高对比模式"`: toggles `deviceProfile.einkHighContrastMode` (`einkActive ? "off" : "on"`), calls `this.saveDeviceProfile(...)` (writes ONLY to `DeviceStorageAdapter`, NEVER `saveData`), reapplies `ReadabilityFlagsManager`, and shows `new Notice(...)`.
  2. `id: "refresh-readable-md-layout"`, `name: "刷新当前视图表格与宽图排版"`: invokes `this.breakoutManager.refreshAll()` and re-scans active `MarkdownView` instances.
- **`src/settings.ts` Additions**:
  - Top of Section 1 (`本机屏幕专属档案`): adds `einkHighContrastMode` dropdown (`自动检测` / `强制开启` / `关闭`) and updates top status pill (`当前设备：墨水屏高对比已激活（仅本机）` vs `当前设备：桌面显示 · 墨水屏关闭`).
  - Section 2 -> Group 3 (`三、全局长文阅读增强`): adds toggles for `enableWideMermaidBreakout`, `enableWideCodeBreakout`, `enableCjkAutospaceAndWrap`, `enableHeadingRhythm`, `enableThinScrollbars`.

---

## 5. Multi-Dimensional Verification Gate

| Gate Dimension | Exact Command / Test File | Mandatory Pass Criteria |
| :--- | :--- | :--- |
| **1. Typecheck & Build** | `npm run typecheck && npm run build` | 0 TS errors; bundle `manifest.json + main.js + styles.css < 35,840` bytes |
| **2. Wide Media Tests** | `npx vitest run tests/wide-media.test.ts` | Parses SVG `viewBox`, numeric `width`, and Mermaid `style="max-width: Npx"`; ignores `%` width; registers with `BreakoutLayoutManager` without creating a second observer; skips `.callout`/`blockquote`/`li`/`.print`; `enableWideCodeBreakout` off by default & breaks out when enabled. |
| **3. E-Ink & Syncthing Isolation Tests** | `npx vitest run tests/eink-isolation.test.ts` | `detectEinkDevice()` returns `true` for Boox/Kindle/Kobo/Supernote/Bigme/Hisense/Meebook UA and `(monochrome)`, and **`false`** for desktop with `prefers-reduced-motion: reduce`; toggling E-Ink command/dropdown writes ONLY to `DeviceStorageAdapter` and proves `data.json` spy/buffer is **100% byte-identical**; `clear()` removes all 4 `rmd-*` body classes on unload. |
| **4. Compat Ratchet** | `npx vitest run tests/compat-ratchet.test.ts` | All 7 Seam Lock #6 assertions pass after adding full `eink.css` + `M1`–`M6` CSS (zero banned Chr-85 selectors, ES2018 AST valid, `< 35 KB`). |
| **5. Clipboard Zero-Space & Playwright Visual Gate** | `node tests/visual/phase2-visual.mjs` | ① **Clipboard test**: selecting/copying mixed CJK/ASCII/digit paragraph under `body.rmd-cjk-autospace` returns exact original text with **0 injected spaces**.<br>② **`QC-09` E-Ink Dense Crops (`VP-EINK-LANDSCAPE` `1024×768` & `VP-EINK-PORTRAIT` `768×1024`)**: computed `backgroundColor === rgb(255, 255, 255)` on canvas/td, `rgb(214, 232, 255)` on `th`, `rgb(0, 0, 0)` text & borders (`2px` th / `1.5px` td), `boxShadow === "none"`, `transitionDuration === "0s"`, crisp BOOX pastel Callouts, 0 T5 fade shadows.<br>③ **Mermaid 4K/Desktop Breakout & Zoom Modal**: wide `1280px` Mermaid SVG breaks out symmetrically in `VP-DESKTOP-LIGHT` & `VP-4K-SINGLE`; click opens `DiagramZoomModal` cleanly; zoom `+`/`−`/fit/`Esc` verified.<br>④ **M3 Heading Rhythm & M6 Thin Scrollbars**: verified in Light & Dark modes. |

---

## 6. Pre-Commit Status & Reflection Protocol + Execution Record Ledger

Before `@ops-scribe` creates the atomic Phase 2 git commit (`feat(readability): add Mermaid/code breakout, CJK autospace, heading rhythm, thin scrollbars, and isolated E-Ink profile`), verify every item and fill actual results:

- [x] `npm run typecheck && npm run build` passed; actual byte counts recorded (`D-008`: `< 92,160 B` raw & `< 35,840 B` Gzip L9)
- [x] All Vitest suites (`compat-ratchet`, `device-storage`, `sizer`, `breakout`, `freeze-scroll`, `live-preview-safety`, `wide-media`, `eink-isolation`) 100% green (`8/8` suites, `49/49` PASS)
- [x] Playwright `phase2-visual.mjs` passed (including `QC-09` zoomed crops, Mermaid breakout & zoom modal, and clipboard zero-injected-space check)
- [x] Verified E-Ink toggle leaves `data.json` byte-identical (`saveDataDelta = 0`)
- [x] `@architect` Phase 2 code & visual gate review APPROVED (`#56`)
- [x] Newly discovered pitfalls logged in `docs/DECISIONS_AND_LESSONS.md` (`L-020`) AND cross-referenced in `docs/plans/phase-3-micro-interactions.md` §2.2

### Phase 2 Execution Record Ledger (Populated Prior to Commit)

| Metric / Deliverable | Actual Result | Evidence / Artifact Link |
| :--- | :--- | :--- |
| **Typecheck & Bundle Size (`D-008`)** | `tsc --noEmit`: `0` errors; `manifest.json=422 B (296 B gz)`, `main.js=59,924 B (18,426 B gz)`, `styles.css=27,393 B (5,026 B gz)` -> **`87,739 B / 92,160 B` raw (`95.2%`), `23,748 B / 35,840 B` Gzip L9 (`66.3%`)** | `npm run typecheck && npm run build` (`#54`, `#55`, `#56`) |
| **Vitest Suites (`wide-media`, `eink-isolation` + regression)** | `8/8` suites, `49/49` tests `PASS` (`eink-isolation` 5, `wide-media` 3 + all 6 Phase 0–1 suites) | `npm test` (`#55`, `#56`) |
| **Clipboard Zero-Injected-Space Verification** | `PASS` — live Chromium-140 `text-autospace: normal`, selection/copy `exactMatch=true` (`0` injected spaces) | `tests/visual/phase2-visual.mjs` (`#55`, `#56`) |
| **Playwright `QC-09` E-Ink, Mermaid & Scrollbar Visual Gate** | `PASS` (`0` console errors; `QC-09` `#FFFFFF`/`#000000`/`#D6E8FF` + BOOX pastel Callouts + `0` shadows/transitions; `M1` 4K & desktop Mermaid `centerDelta=0px` + `DiagramZoomModal` zoom/pan/fit/`Esc`; `M3` heading rhythm; `M6` thin Light/Dark scrollbars; `saveDataDelta=0`) | `npm run test:visual` (`tests/visual/run-visual.mjs` + `phase2-visual.mjs`, `#55`, `#56`) |
| **New Pitfalls / Lessons Logged (`L-020`)** | `L-020` (Chromium/Blink DPR=1 snaps CSS `1.5px` borders to `1px` in `getComputedStyle()`, while `2px` sticky seams resolve at `2px`) | `docs/DECISIONS_AND_LESSONS.md` (`L-020`) |
| **Architecture Gate Verdict & Commit SHA** | `APPROVED` (`0` Blocking, `0` Major — `#56`); atomic commit recorded in `docs/plans/README.md` §4 | Gate `#56` (`npm run verify:all` exit `0`) |
