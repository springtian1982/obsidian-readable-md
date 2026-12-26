# Phase 0 Implementation Plan — Engineering Scaffold, ES2018/Compat Ratchet, Shared Contracts & Playwright Visual Harness

> **Plan Path**: `docs/plans/phase-0-foundation.md`  
> **Master Index**: [docs/plans/README.md](./README.md)  
> **Upstream Contracts**: [docs/01_obsidian_readable_md_architecture_and_design.md](../01_obsidian_readable_md_architecture_and_design.md) · [docs/02_upstream_research_and_contracts.md](../02_upstream_research_and_contracts.md) · [docs/DESIGN.md](../DESIGN.md) · [docs/DECISIONS_AND_LESSONS.md](../DECISIONS_AND_LESSONS.md)  
> **Phase Status**: `MISSION I: APPROVED — Gate #24` | `MISSION II: COMPLETED — Gate #35`

---

## 1. Phase Goal, Scope & Positioning

Phase 0 establishes the deterministic engineering foundation, immutable cross-phase TypeScript contracts, automated ES2018/Chromium-85/bundle-size safety ratchets, dual-layer persistence adapter, parameterized vault installer, and High-Fidelity Obsidian DOM Playwright visual harness. **Zero feature regressions can enter Phase 1–3 once Phase 0's automated gates are green.**

### 1.1 Core / Persistence / Toolchain Scope ("Backend")
- **Build & Packaging Toolchain**: `package.json` (zero runtime `dependencies`, pinned `obsidian@1.16.0` devDependency), `tsconfig.json` (`ES2018`, `strict: true`), `esbuild.config.mjs` (`--target=es2018`, CJS `main.js` + deterministic `styles/styles.css` -> root `styles.css` copy + bundle byte audit), `manifest.json` (`id: "readable-md"`, `minAppVersion: "1.5.0"`, `isDesktopOnly: false`), `.gitignore`, `vitest.config.ts`.
- **Immutable Shared Contracts**: `src/types.ts` (all Phase 0–3 interfaces locked upfront) and `src/constants.ts` (18 synced `data.json` defaults + `version`, 3 device-local `localStorage` defaults, numeric bounds, DOM exclusion selectors, regexes).
- **Dual-Layer Persistence & Schema**: `src/storage/settings-schema.ts` (pure merge/clamp/effective-config resolution handling `0` vs `null`) and `src/storage/device-storage.ts` (`DeviceStorageAdapter` supporting native `v1.16.x` `app.loadLocalStorage`/`saveLocalStorage` + `< 1.8.7` vault-scoped `window.localStorage` fallback + memory fallback).
- **Automated Ratchet & Storage Tests**: `tests/compat-ratchet.test.ts` (Seam Lock #6: `acorn` ES2018 AST parse on built `main.js`, ES2020+ runtime API banlist, unguarded `saveLocalStorage` scan, Chromium 85 CSS banlist, 0 runtime deps, `< 35,840` bytes ceiling) and `tests/device-storage.test.ts` (`v1.16.x` native mock + `1.5–1.6` fallback mock + `DeferredView` helper + `data.json` isolation).
- **Parameterized Deployment Script**: `scripts/install-to-vault.sh` (`--vault <path>`, safe `--dry-run` default preview, `--apply` copy + SHA-256 verification of `manifest.json`, `main.js`, `styles.css`).

### 1.2 Pipelines / UI-UX / Visual Scope ("Frontend")
- **Minimal Plugin Lifecycle Shell**: `src/main.ts` (`ReadableMdPlugin` subclassing `obsidian.Plugin`, loading dual-layer storage, exposing typed config accessors & `DeferredView`-safe `getMarkdownViews()`, zero-leak `onunload()` skeleton).
- **Base Design Token CSS Scaffold**: `styles/styles.css` (unlayered, Chromium-85-compliant Section 1 `--rmd-*` tokens across `.theme-light`, `.theme-dark`, `body.rmd-eink-mode`, `@media print` & `.print`, plus Seam Lock #1 modal width variable anchor and Seam Lock #2 `.rmd-table-host` / `table.rmd-sized` structural reset anchors).
- **High-Fidelity Obsidian DOM + Playwright Visual Harness**: `tests/visual/` (`chromium-launcher.ts`, `viewports.ts` defining all 9 viewport profiles incl. `VP-4K-SINGLE` & `VP-4K-SPLIT`, `fixtures/obsidian-base.css`, `fixtures/obsidian-shell.html`, `crop-helper.ts`, and `run-visual-smoke.mjs` verifying baseline token rendering with 0 console errors).

---

## 2. Prerequisites, Upstream Dependencies & Inherited Lessons

### 2.1 Mandatory Input Artifacts
- `docs/01_obsidian_readable_md_architecture_and_design.md` (§1.2, §6, §7)
- `docs/02_upstream_research_and_contracts.md` (§2.1–§2.5, §3, §4 `P-06`/`P-07`/`P-08`/`P-15`, §5.2 `src/types.ts`)
- `docs/DESIGN.md` (§2, §3, §4, §6.1, §7)
- `docs/DECISIONS_AND_LESSONS.md` (`D-001`–`D-007`, `L-001`–`L-006`)
- `AGENTS.md`, `.agents/rules/runtime-compat-and-redlines.md`, `.agents/rules/obsidian-dom-and-ui-charter.md`

### 2.2 Inherited Pitfalls & Seam Locks Addressed in Phase 0
| Ref | Pitfall / Seam Lock | Mandatory Phase 0 Enforcement |
| :--- | :--- | :--- |
| **`D-006` / `P-07`** | `app.saveLocalStorage` native in `v1.16.x`, missing in `1.5.x–1.8.6`; returns object or string. | `DeviceStorageAdapter` runtime-checks `typeof app.loadLocalStorage === "function" && typeof app.saveLocalStorage === "function"`, handles both object & JSON string payloads, and falls back to vault-scoped `window.localStorage` (`${appId \|\| vault.getName() \|\| "default"}:readable-md:device-profile`). |
| **`D-006` / `P-08`** | `DeferredView` placeholders in `v1.7.2–v1.16.x` crash unsafe `as MarkdownView` casts. | Export `getActiveMarkdownViews(app)` in `src/main.ts` using strict `leaf.view instanceof MarkdownView`. |
| **`D-007` / `P-15`** | 4K displays (`2560×1440@1.5x` / `3840×2160`) need `960–3200 + 0` cap range, integer `deltaPx`, and 4K Playwright coverage. | Lock `BreakoutDecision.deltaPx` in `src/types.ts`; include `VP-4K-SINGLE` & `VP-4K-SPLIT` in `tests/visual/viewports.ts`. |
| **Seam Lock #1 (`L-001`)** | `clamp(960px, val, 94vw)` overflows `390px`/`768px` viewports. | Lock `width: min(94vw, max(720px, var(--rmd-modal-target-w, 94vw)))` rule in `styles/styles.css` modal base scaffold. |
| **Seam Lock #2 (`L-002`)** | Theme `overflow-x: auto` clips `top: -13px` hover pill and breaks sticky `thead`. | Lock `.rmd-table-host { position: relative; overflow: visible !important; margin-top: 16px; }` & `table.rmd-sized { display: table; overflow: visible; }` in `styles/styles.css`. |
| **Seam Lock #6 (`L-006` / `P-06`)** | `esbuild --target=chrome85` leaves `??=` intact (crashes Boox `85.0.4178.0`); modern CSS silently drops. | Enforce `--target=es2018` in `esbuild.config.mjs` AND codify full 7-point `tests/compat-ratchet.test.ts` gate in Phase 0. |
| **Planner Nuance A** | JS `0 \|\| 1440` falsy bug silently reverts `deviceMaxBreakoutWidthPx: 0` (无上限) to `1440`. | `resolveEffectiveConfig()` MUST use `device.deviceMaxBreakoutWidthPx !== null ? device.deviceMaxBreakoutWidthPx : settings.maxBreakoutWidthPx` and test `device = 0, vault = 1440` explicitly in `tests/device-storage.test.ts`. |

---

## 3. Parallel Execution Topology & File Ownership Lock Table

In MISSION II, Phase 0 executes in **2 sequential sub-waves** (Wave 0A locks toolchain + contracts, then Wave 0B fans out 3 non-overlapping workers in parallel):

```mermaid
flowchart LR
    W0A["Wave 0A (Serial — Core Engineer)\npackage.json, tsconfig.json, esbuild.config.mjs,\nmanifest.json, vitest.config.ts, .gitignore,\nsrc/types.ts, src/constants.ts"]
    W0B1["Wave 0B-1 (Core/Backend)\nsrc/storage/settings-schema.ts\nsrc/storage/device-storage.ts\nsrc/main.ts\nscripts/install-to-vault.sh"]
    W0B2["Wave 0B-2 (Frontend/CSS)\nstyles/styles.css (Tokens + Seam Anchors)"]
    W0B3["Wave 0B-3 (QA/Visual)\ntests/compat-ratchet.test.ts\ntests/device-storage.test.ts\ntests/visual/**"]
    GATE["Phase 0 Gate\ntsc + build + vitest + visual smoke\n+ architect review -> ops-scribe commit"]

    W0A --> W0B1
    W0A --> W0B2
    W0A --> W0B3
    W0B1 --> GATE
    W0B2 --> GATE
    W0B3 --> GATE
```

### Exclusive File Ownership Lock Table (Zero Overlap)
| Lane / Worker | Wave | Exclusive Owned Paths | Must NOT Touch |
| :--- | :---: | :--- | :--- |
| **`core-engineer`** | 0A -> 0B-1 | `package.json`, `tsconfig.json`, `esbuild.config.mjs`, `manifest.json`, `vitest.config.ts`, `.gitignore`, `src/types.ts`, `src/constants.ts`, `src/storage/settings-schema.ts`, `src/storage/device-storage.ts`, `src/main.ts`, `scripts/install-to-vault.sh` | `styles/styles.css`, `tests/visual/**` |
| **`ui-engineer`** | 0B-2 | `styles/styles.css` | `src/storage/**`, `src/types.ts`, `tests/**` |
| **`qa-visual`** | 0B-3 | `tests/compat-ratchet.test.ts`, `tests/device-storage.test.ts`, `tests/visual/**` | `src/**`, `styles/styles.css`, `scripts/**` |

### Shared Interface Freeze & Board Handoff Protocol
1. `core-engineer` completes Wave 0A (`npm install` + `src/types.ts` + `src/constants.ts` + build scripts) and posts `@ui-engineer @qa-visual Wave 0A contracts frozen: src/types.ts & src/constants.ts ready`.
2. `ui-engineer` and `qa-visual` start immediately in parallel with zero file overlap.
3. Once all three Wave 0B lanes finish, `qa-visual` runs the full Phase 0 Verification Gate (§5) and notifies `@architect` for Phase 0 review; upon `@architect` sign-off, `@ops-scribe` updates the Phase 0 Execution Record Ledger (§6) and creates the atomic Phase 0 commit.

---

## 4. Detailed Step-by-Step Engineering Specification

### 4.1 Toolchain, Manifest & Build Pipeline (`core-engineer`)

1. **`manifest.json`**:
   ```json
   {
     "id": "readable-md",
     "name": "Readable MD — Smart Tables & Prose",
     "version": "0.1.0",
     "minAppVersion": "1.5.0",
     "description": "Zero-mutation CJK smart table column sizing, 4K symmetrical wide-table & Mermaid breakout, 2D sticky freeze, and Syncthing-safe E-Ink readability.",
     "author": "springtian1982",
     "authorUrl": "https://github.com/springtian1982/obsidian-readable-md",
     "isDesktopOnly": false
   }
   ```
2. **`package.json`**:
   - **Zero `dependencies` block** (only `devDependencies`).
   - Pin `"obsidian": "1.16.0"`, plus `"typescript"`, `"esbuild"`, `"vitest"`, `"jsdom"`, `"@types/node"`, `"acorn"`, `"playwright-core"`.
   - Scripts:
     - `"typecheck": "tsc --noEmit"`
     - `"build": "node esbuild.config.mjs --production"`
     - `"build:dev": "node esbuild.config.mjs"`
     - `"test": "vitest run"`
     - `"test:visual": "node tests/visual/run-visual-smoke.mjs"`
     - `"verify:all": "npm run typecheck && npm run build && npm test && npm run test:visual"`
3. **`tsconfig.json`**:
   - `compilerOptions`: `"target": "ES2018"`, `"lib": ["ES2018", "DOM", "DOM.Iterable"]`, `"module": "ESNext"`, `"moduleResolution": "Bundler"`, `"strict": true`, `"noImplicitAny": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`, `"isolatedModules": true`, `"esModuleInterop": true`, `"skipLibCheck": true`, `"noEmit": true`, `"types": ["node"]`.
   - `include`: `["src/**/*.ts", "tests/**/*.ts"]`.
4. **`esbuild.config.mjs`**:
   - Bundles `src/main.ts` -> `main.js` with `format: "cjs"`, `target: "es2018"`, `platform: "browser"`, `bundle: true`, `minify: isProd`, `sourcemap: isProd ? false : "inline"`, `external: ["obsidian", "electron", "@codemirror/autocomplete", "@codemirror/collab", "@codemirror/commands", "@codemirror/language", "@codemirror/lint", "@codemirror/search", "@codemirror/state", "@codemirror/view", "@lezer/common", "@lezer/highlight", "@lezer/lr"]`.
   - Copies `styles/styles.css` -> `styles.css` (repo root) on every build.
   - Prints deterministic byte breakdown (`manifest.json`, `main.js`, `styles.css`, total vs `35840` bytes) and exits non-zero if `total >= 35840` in production mode.
5. **`.gitignore`**:
   - Ignores `node_modules/`, `/main.js`, `/styles.css` (authored SSOT is `styles/styles.css`), `tests/visual/artifacts/`, `coverage/`, `*.tsbuildinfo`.
6. **`vitest.config.ts`**:
   - `test: { environment: "jsdom", include: ["tests/**/*.test.ts"], exclude: ["tests/visual/**", "node_modules/**"] }`.

### 4.2 Immutable Shared Contracts (`src/types.ts` & `src/constants.ts`)

1. **`src/types.ts`** (zero `obsidian` imports):
   - Export ALL types from `docs/02_upstream_research_and_contracts.md` §5.2 verbatim:
     `StickyHeaderMode`, `EinkMode`, `DeviceBreakoutOverride`, `ColumnTier`, `CellWrapClass`, `ScrollBranchMode`, `PipelineMode`, `SortDirection`, `ReadableMdSettings`, `DeviceProfile`, `EffectiveConfig`, `ColumnSpec`, `TableSizingResult`, `PaneGeometry`, `BreakoutDecision`, `TableSortState`, `DeviceStorageAdapter`, `ObsidianAppStorageHost`.
   - Add the following locked helper interfaces needed across Phase 1–3 so Phase 1–3 never edit `src/types.ts` unnecessarily:
     ```ts
     export type NoteBreakoutOverride = "none" | "no-breakout" | "table-full";

     export interface FreezeViewportDecision {
       scrollBranch: ScrollBranchMode;
       stickyHeader: boolean;
       stickyFirstCol: boolean;
       stickyFirstColWidthPx: number;
     }

     export interface EinkDetectionEnv {
       userAgent: string;
       matchMedia?: (query: string) => { matches: boolean };
     }

     export interface BreakoutContextInput {
       desiredWidthPx: number;
       tableMinWidthPx: number;
       bodyRowCount: number;
       hasSpan: boolean;
       firstColMinPx: number;
       pipelineMode: PipelineMode;
       isNested: boolean;
       breakoutEnabled: boolean;
       stickyHeaderMode: StickyHeaderMode;
       tallMatrixRowThreshold: number;
       stickyFirstColumnOnOverflow: boolean;
     }
     ```
2. **`src/constants.ts`** (zero `obsidian` imports):
   - `DEFAULT_SETTINGS: ReadableMdSettings` with exact 18 feature keys + `version: 1` (`docs/01` §6.1).
   - `DEFAULT_DEVICE_PROFILE: DeviceProfile` with exact 3 local keys (`docs/01` §6.2).
   - `DEVICE_PROFILE_STORAGE_KEY = "readable-md:device-profile"`.
   - Parameterized tuning constants (`BREAKOUT_MIN_PX = 960`, `BREAKOUT_MAX_PX = 3200`, `GUTTER_MIN_PX = 12`, `GUTTER_MAX_PX = 64`, `TALL_MATRIX_MIN_ROWS = 10`, `TALL_MATRIX_MAX_ROWS = 40`, `PROPS_COMPACT_MIN = 3`, `PROPS_COMPACT_MAX = 12`, `SINGLE_COL_CAP_PX = 360`, `STICKY_FIRST_COL_MAX_PX = 220`, `RESIZE_HYSTERESIS_PX = 2`, `HEADER_WRAP_THRESHOLD_UNITS = 18`, `LONG_TOKEN_MIN_LEN = 22`, `SAMPLE_MAX_ROWS = 60`, `NUMERIC_MIN_CELLS = 2`, `NUMERIC_MATCH_RATIO = 0.8`, `BUNDLE_BUDGET_BYTES = 35840`).
   - Shared selectors & regexes:
     - `CJK_FULLWIDTH_CHAR_RE = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/`
     - `EINK_UA_RE = /\b(Onyx|BOOX|Nova\d*|MaxLumi|NoteAir|TabUltra|Palma|GoColor|Poke\d*|Kindle|Kobo|Supernote|Bigme|Hisense|Meebook)\b/i`
     - `NESTED_BREAKOUT_BLOCKLIST_SELECTOR = ".callout, blockquote, li, .hover-popover, .markdown-embed, .canvas-node"`
     - `HARD_EXCLUDED_TABLE_SELECTOR = ".bases-view, .bases-table-view"`
     - `DATAVIEW_TABLE_SELECTOR = ".dataview.table-view-table, .block-language-dataview"`

### 4.3 Dual-Layer Persistence (`src/storage/settings-schema.ts` & `src/storage/device-storage.ts`)

1. **`src/storage/settings-schema.ts`**:
   - `clampInt(val, min, max, fallback)`: returns rounded integer clamped to `[min, max]` if finite number, else `fallback`.
   - `sanitizeBreakoutCap(val, fallback)`: returns `0` if `val === 0`; otherwise if finite number `> 0`, clamps to `[960, 3200]`; otherwise `fallback`.
   - `sanitizeNullableBreakoutCap(val)`: returns `null` if `val === null || val === undefined || val === ""`; returns `0` if `val === 0 || val === "0"`; otherwise parses finite number and clamps to `[960, 3200]` (invalid -> `null`).
   - `mergeSettings(raw: unknown): ReadableMdSettings`: defensively merges arbitrary `data.json` object over `DEFAULT_SETTINGS`, validating every boolean, enum (`stickyHeaderMode`), and bounded integer (`maxBreakoutWidthPx`, `paneEdgeGutterPx`, `tallMatrixRowThreshold`, `compactPropertiesThreshold` allowing `0` or `[3, 12]`).
   - `mergeDeviceProfile(raw: unknown): DeviceProfile`: defensively validates `einkHighContrastMode`, `deviceBreakoutOverride`, and `deviceMaxBreakoutWidthPx`.
   - `resolveEffectiveConfig(settings, device, einkAutoDetected): EffectiveConfig`:
     - `einkActive = device.einkHighContrastMode === "on" ? true : device.einkHighContrastMode === "off" ? false : einkAutoDetected`
     - `breakoutEnabled = device.deviceBreakoutOverride === "force-on" ? true : device.deviceBreakoutOverride === "force-off" ? false : settings.enableWideTableBreakout`
     - `effectiveMaxBreakoutWidthPx = device.deviceMaxBreakoutWidthPx !== null ? device.deviceMaxBreakoutWidthPx : settings.maxBreakoutWidthPx` *(strict `!== null` — preserves `0` uncapped!)*.
2. **`src/storage/device-storage.ts`**:
   - `buildVaultScopedFallbackKey(app: ObsidianAppStorageHost): string`: computes `${app.appId || (app.vault && typeof app.vault.getName === "function" ? app.vault.getName() : "") || "default"}:${DEVICE_PROFILE_STORAGE_KEY}`.
   - `createDeviceStorageAdapter(app: ObsidianAppStorageHost, fallbackStorage?: Storage | null): DeviceStorageAdapter`:
     - **Primary (`v1.16.x` native)**: if `typeof app.loadLocalStorage === "function" && typeof app.saveLocalStorage === "function"`, sets `storageBackend = "obsidian-app-localstorage"`. On `load()`, reads `app.loadLocalStorage(DEVICE_PROFILE_STORAGE_KEY)`: if `typeof raw === "string"`, `JSON.parse` inside `try/catch`; feeds result into `mergeDeviceProfile()`. On `save(profile)`, persists sanitized object via `app.saveLocalStorage(DEVICE_PROFILE_STORAGE_KEY, mergeDeviceProfile(profile))`. On `clear()`, calls `app.saveLocalStorage(DEVICE_PROFILE_STORAGE_KEY, null)`.
     - **Fallback (`< 1.8.7`)**: uses provided `fallbackStorage` or guarded `typeof window !== "undefined" ? window.localStorage : null`, sets `storageBackend = "window-localstorage-fallback"`, persists `JSON.stringify(mergeDeviceProfile(profile))` under vault-scoped key inside `try/catch`.
     - **Memory Fallback**: if storage throws `SecurityError` or is unavailable, sets `storageBackend = "memory-fallback"` and retains state in closure memory without throwing.

### 4.4 Minimal Lifecycle Shell (`src/main.ts`) & Parameterized Installer (`scripts/install-to-vault.sh`)

1. **`src/main.ts`**:
   - `export function getActiveMarkdownViews(app: App): MarkdownView[]`: iterates `app.workspace.iterateAllLeaves`, collecting only `leaf.view instanceof MarkdownView` (100% safe for `v1.16.x` `DeferredView`).
   - `export default class ReadableMdPlugin extends Plugin`:
     - Fields: `settings: ReadableMdSettings`, `deviceProfile: DeviceProfile`, `deviceStorage!: DeviceStorageAdapter`.
     - `async onload()`: loads `this.settings = mergeSettings(await this.loadData())`, initializes `this.deviceStorage = createDeviceStorageAdapter(this.app as unknown as ObsidianAppStorageHost)`, loads `this.deviceProfile = this.deviceStorage.load()`, registers Phase 1–3 extension hooks cleanly (`refreshAllViews()`).
     - `async saveSettings(partial)`: updates `this.settings = mergeSettings(...)`, writes `await this.saveData(this.settings)` ONLY.
     - `saveDeviceProfile(partial)`: updates `this.deviceProfile = mergeDeviceProfile(...)`, writes `this.deviceStorage.save(this.deviceProfile)` ONLY (NEVER calls `saveData`!).
     - `onunload()`: deterministic cleanup hook (removes any body classes / inline styles / observers registered by Phase 1–3).
2. **`scripts/install-to-vault.sh`** (`chmod +x`, `set -euo pipefail`):
   - CLI options: `--vault <path>` (required; no hardcoded personal paths!), `--dry-run` (default behavior when `--apply` is omitted), `--apply` (actually copies), `--plugin-id <id>` (default `readable-md`), `--help`.
   - Checks repo root contains `manifest.json`, `main.js`, `styles.css` (if missing, prints `ERROR: Missing build artifacts. Run 'npm run build' first.` and exits `1`).
   - Checks `<vault>/.obsidian` exists (prevents copying into an arbitrary non-vault directory; exits `1` if missing).
   - Computes and displays file sizes + `sha256sum` for each of the 3 artifacts and target `<vault>/.obsidian/plugins/<plugin-id>/`.
   - In `--dry-run` mode: prints `[DRY-RUN]` plan and exits `0` without modifying the vault.
   - In `--apply` mode: `mkdir -p`, copies ONLY `manifest.json`, `main.js`, `styles.css`, verifies post-copy `sha256sum` equality for all 3 files, and prints Obsidian reload instructions.

### 4.5 Base CSS Token Scaffold (`styles/styles.css` — `ui-engineer`)

- Strictly **unlayered** and 100% Chromium-85 compliant (zero `@layer`, `:has()`, `:is()`, `:where()`, `light-dark()`, `inset:`, `overflow-x: clip`, `100vw`, `container-type`).
- Organized with the 8 canonical comment headers from `docs/DESIGN.md` §7:
  1. `/* 1. Design Tokens (Light / Dark / E-Ink / Print) */` — full `--rmd-*` token set from `docs/DESIGN.md` §3.1–§3.4 bound to Obsidian `--*` variables with calibrated fallbacks.
  2. `/* 2. Smart Table Sizing (Phase 1) */` — base Seam Lock #2 anchor `table.rmd-sized { display: table; overflow: visible; width: 100%; font-variant-numeric: tabular-nums; --table-column-min-width: 0; --table-column-max-width: none; }`.
  3. `/* 3. Breakout & 3-Branch Freeze (Phase 1) */` — base Seam Lock #2 anchor `.rmd-table-host { position: relative; overflow: visible !important; margin-top: 16px; }`.
  4. `/* 4. Hover Actions & Modals (Phase 2/3) */` — base Seam Lock #1 anchor `.modal.rmd-fullscreen-modal { width: min(94vw, max(720px, var(--rmd-modal-target-w, 94vw))); max-width: 94vw; height: 90vh; max-height: 90vh; }`.
  5. `/* 5. Settings Tab (Phase 1/3) */` — placeholder marker.
  6. `/* 6. Prose Readability M1-M6 (Phase 2) */` — placeholder marker.
  7. `/* 7. E-Ink High-Contrast Profile (Phase 2) */` — core `body.rmd-eink-mode` token overrides (`#ffffff`, `#000000`, `#d6e8ff`, zero shadows/transitions).
  8. `/* 8. Print / PDF Reset (Phase 1) */` — `@media print` and `.print` base variable reset.

### 4.6 Automated Ratchet, Storage Tests & Playwright Visual Harness (`qa-visual`)

1. **`tests/compat-ratchet.test.ts`** (Seam Lock #6 — 7 non-negotiable assertions):
   - **Check 1 (ES2018 AST Parse)**: Reads built `main.js` and runs `acorn.parse(code, { ecmaVersion: 2018, sourceType: "script" })` — MUST succeed with 0 syntax errors.
   - **Check 2 (ES2020+ Runtime API Banlist)**: Walks the parsed `acorn` AST of built `main.js` (and scans `src/**/*.ts`) verifying zero calls to `replaceChildren`, `replaceAll`, `structuredClone`, `Object.hasOwn`, `.at(...)`, and zero `{ behavior: "instant" }` properties.
   - **Check 3 (Storage Seam Isolation)**: Scans every `src/**/*.ts` file EXCEPT `src/storage/device-storage.ts` and `src/types.ts` for `loadLocalStorage` or `saveLocalStorage` -> MUST find 0 occurrences.
   - **Check 4 (Chromium 85 CSS Banlist)**: Strips `/* ... */` comments from `styles/styles.css` (and built `styles.css`) and asserts 0 matches for `/@layer\b/`, `/:has\s*\(/`, `/:is\s*\(/`, `/:where\s*\(/`, `/light-dark\s*\(/`, `/(?:^|[;\s{])inset\s*:/`, `/overflow-[xy]\s*:\s*clip\b/`, `/\b100vw\b/`, `/container-type\s*:/`.
   - **Check 5 (Zero Runtime Dependencies)**: Parses `package.json` and asserts `!pkg.dependencies || Object.keys(pkg.dependencies).length === 0`.
   - **Check 6 (Manifest Contract)**: Parses `manifest.json` and asserts `id === "readable-md"`, `minAppVersion === "1.5.0"`, `isDesktopOnly === false`.
   - **Check 7 (`< 35 KB` Bundle Budget)**: Stats `manifest.json`, built `main.js`, and built `styles.css` and asserts `totalBytes < 35840`.
2. **`tests/device-storage.test.ts`**:
   - Verifies native `v1.16.x` backend (`app.loadLocalStorage`/`saveLocalStorage`) with object return, JSON string return, malformed JSON recovery, and `clear()`.
   - Verifies `< 1.8.7` fallback (`loadLocalStorage === undefined`) writes vault-scoped key `${appId}:readable-md:device-profile` and falls back to `vault.getName()` when `appId` is missing.
   - Verifies `resolveEffectiveConfig()` resolves `deviceMaxBreakoutWidthPx === 0` to `0` (uncapped) even when `settings.maxBreakoutWidthPx === 1440`, and resolves `null` to `1440`.
   - Verifies `getActiveMarkdownViews()` skips mock `DeferredView` placeholders while returning valid `MarkdownView` instances.
   - Verifies `saveDeviceProfile()` NEVER touches `saveData()` (`data.json` spy called `0` times).
3. **Playwright Visual Harness (`tests/visual/`)**:
   - `tests/visual/chromium-launcher.ts`: Checks `process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`, then scans `~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome` (preferring newest revision, e.g., `chromium-1255/chrome-linux64/chrome`), then falls back to Playwright default executable.
   - `tests/visual/viewports.ts`: Exports exact **9 viewport profiles** from `docs/DESIGN.md` §6.1:
     - `VP-4K-SINGLE` (`2560×1440`, `deviceScaleFactor: 1.5`, plus `3840×2160 @ 1`)
     - `VP-4K-SPLIT` (`2560×1440`, dual `1280px` split leaves)
     - `VP-DESKTOP-LIGHT` (`1440×900`, `.theme-light`)
     - `VP-DESKTOP-DARK` (`1440×900`, `.theme-dark`)
     - `VP-SPLIT-GUTTER` (`960×800`, `.theme-light`, Live Preview `.cm-gutters` `56px`)
     - `VP-EINK-LANDSCAPE` (`1024×768`, `body.rmd-eink-mode`)
     - `VP-EINK-PORTRAIT` (`768×1024`, `body.rmd-eink-mode`)
     - `VP-MOBILE` (`390×844`, `.theme-light`)
     - `VP-PRINT` (`794×1123`, `emulateMedia({ media: "print" })` + `.print`)
   - `tests/visual/fixtures/obsidian-base.css` & `obsidian-shell.html`: High-fidelity Obsidian DOM scaffold reproducing exact `.workspace-leaf-content`, `.view-header`, `.markdown-preview-view.is-readable-line-width` (`--file-line-width: 700px`), `.markdown-preview-sizer`, `.metadata-container`, `div.el-table > table`, `.callout`, `blockquote`, `li`, `.hover-popover`, `.block-language-mermaid > .mermaid > svg`, `.bases-view`, `.dataview.table-view-table`, AND Live Preview `.markdown-source-view.mod-cm6.is-live-preview > .cm-editor > .cm-scroller > .cm-sizer > .cm-gutters + .cm-contentContainer > .cm-content > .cm-embed-block.markdown-rendered.cm-table-widget > .table-wrapper > table.table-editor` + `.table-col-btn` / `.table-row-btn` / `.table-col-drag-handle` / `.table-row-drag-handle`.
   - `tests/visual/crop-helper.ts`: Utility `captureDenseCrop(page, locatorOrRect, outPath, paddingPx)` that verifies element bounding box, scrolls into view or specified `(scrollTop, scrollLeft)`, captures clipped high-DPI PNG into `tests/visual/artifacts/`, and returns quantitative rect/computed-style metrics.
   - `tests/visual/run-visual-smoke.mjs`: Phase 0 smoke test loading `obsidian-shell.html` + built `styles.css` in headless Chromium across `VP-DESKTOP-LIGHT`, `VP-DESKTOP-DARK`, `VP-EINK-LANDSCAPE`, `VP-4K-SINGLE`, `VP-4K-SPLIT`, and `VP-PRINT`, asserting: 0 console errors, 0 page errors, computed CSS tokens match Light/Dark/E-Ink specs (`#ffffff`, `#1e1e1e`, `#d6e8ff`), `--file-line-width` resolves to `700px`, and Seam Lock #1 modal width on `390px` viewport is `<= 367px` (`94vw`, NOT `960px`!).

---

## 5. Multi-Dimensional Verification Gate

Every command below MUST exit `0` before Phase 0 sign-off:

| Gate Dimension | Exact Command / Check | Mandatory Pass Criteria |
| :--- | :--- | :--- |
| **1. Type Safety** | `npm run typecheck` (`tsc --noEmit`) | 0 TypeScript errors under `strict: true` & `ES2018` lib |
| **2. Production Build & Size** | `npm run build` | Emits `main.js` + `styles.css`; `manifest.json + main.js + styles.css < 35,840` bytes |
| **3. Unit + Compat Ratchet** | `npm test` (`vitest run`) | All `tests/compat-ratchet.test.ts` (7/7 checks) & `tests/device-storage.test.ts` green |
| **4. Installer Safety** | `bash scripts/install-to-vault.sh --vault /tmp/rmd-test-vault` (dry-run) & `--apply` on temp dir | Default `--dry-run` writes 0 files; `--apply` copies exactly 3 files with matching SHA-256; temp dir removed afterward |
| **5. Visual Harness Smoke** | `npm run test:visual` | Launches cached Chromium cleanly, 0 console/page errors, validates all 9 viewport profile configs + token parity + Seam Lock #1 `390px` modal `<= 94vw` |
| **6. Zero `.md` Mutation** | `git status --short` + diff check | Zero user Markdown files modified; generated `/main.js` & `/styles.css` properly ignored by `.gitignore` |

---

## 6. Pre-Commit Status & Reflection Protocol + Execution Record Ledger

Before `@ops-scribe` creates the atomic Phase 0 git commit (`feat(foundation): scaffold ES2018 build, compat ratchet, shared contracts, and Playwright harness`), the following checklist MUST be verified and filled with **actual** outputs:

- [x] `npm run typecheck` passed (`0` errors)
- [x] `npm run build` passed; actual byte counts recorded below (`< 35,840` bytes)
- [x] `npm test` passed (`compat-ratchet.test.ts` + `device-storage.test.ts` 100% green)
- [x] `npm run test:visual` passed (0 console errors; baseline screenshots inspected)
- [x] `scripts/install-to-vault.sh` dry-run & temp-vault apply verified
- [x] `@architect` Phase 0 code & contract review APPROVED (`#35`)
- [x] Any new pitfalls discovered during Phase 0 appended to `docs/DECISIONS_AND_LESSONS.md` (`L-014`, `L-015`) AND cross-referenced in `docs/plans/phase-1-core-tables.md` §2.2

### Phase 0 Execution Record Ledger (Populated Prior to Commit)

| Metric / Deliverable | Actual Result | Evidence / Artifact Link |
| :--- | :--- | :--- |
| **Typecheck (`tsc --noEmit`)** | `PASS` (`0` errors, `strict: true`, `ES2018`) | `npm run typecheck` (`#33`, `#34`, `#35`) |
| **Bundle Sizes (`manifest.json` + `main.js` + `styles.css`)** | `422 B + 7,044 B + 11,314 B = 18,780 B / 35,840 B` (`52.4%`, `17,060 B` headroom) | `npm run build` (`esbuild --target=es2018`, `3ms`) |
| **Vitest Results (`compat-ratchet` + `device-storage`)** | `2/2` suites, `14/14` tests `PASS` (`compat-ratchet`: `7/7`, `device-storage`: `7/7`) | `npm test` (`tests/compat-ratchet.test.ts`, `tests/device-storage.test.ts`) |
| **Playwright Harness Smoke & Token Verification** | `9/9` VPs + `3840×2160` `PASS` (`0` console/page errors; Seam Lock #1 modal `366.6px` @ `390px`, `722px` @ `768px`, `1384px` @ `4K`) | `npm run test:visual` (`tests/visual/run-visual.mjs`, `#34`, `#35`) |
| **Installer Dry-Run / Temp Apply SHA-256 Check** | `--dry-run` wrote `0` files; `--apply` copied exact `3` files with matching SHA-256; temp dir cleaned | `scripts/install-to-vault.sh` (`#34`, `#35`) |
| **New Pitfalls / Lessons Logged (`L-xxx`)** | `L-014` (`obsidian@1.16.0` types-only Vitest alias -> `tests/mocks/obsidian.ts`), `L-015` (upfront `localStorage` probe -> `memory-fallback`) | `docs/DECISIONS_AND_LESSONS.md` (`L-014`, `L-015`) |
| **Architecture Gate Verdict & Commit SHA** | `APPROVED` (`0` Blocking, `0` Major — `#35`); atomic commit recorded in `docs/plans/README.md` §4 | Gate `#35` (`npm run verify:all` exit `0`) |
