---
trigger: always_on
description: Enforce Obsidian v1.16.x + 1.5.0+/Chromium 85 compatibility, ES2018 & CSS banlists, DeviceStorageAdapter isolation, bundle ceiling, and zero .md mutation.
---

# Runtime Compatibility & Hard Redlines

## 1. Runtime Envelope (`D-006` & `D-007`)
- **Primary Desktop**: Obsidian `v1.16.x` on 4K displays (`obsidian@1.16.0` in `devDependencies`; native `app.loadLocalStorage`/`saveLocalStorage`, `DeferredView`, `.bases-view`, `@supports` CSS enhancements).
- **Backward Floor**: `manifest.json` MUST keep `"minAppVersion": "1.5.0"` and `"isDesktopOnly": false`, and run crash-free on Onyx Boox Nova3 Color (Android 10 WebView / **Chromium `85.0.4178.0`**).
- **Zero Runtime Deps & Dual-Metric Bundle Ceiling (`D-013`)**: `package.json` MUST have zero runtime `dependencies`. Combined release payload (`manifest.json` + built `main.js` + built `styles.css`) MUST stay **`< 45,056` bytes (`< 44 KB`) Gzip L9** AND **`< 147,456` bytes (`< 144 KB`) raw UTF-8** (build JS with `target: "es2018", charset: "utf8"` and minify CSS with `target: "chrome85"` per `L-017`).

## 2. JavaScript / TypeScript Hard Banlist (ES2018)
- Build with `esbuild --target=es2018` (`tsconfig.json`: `"target": "ES2018"`, `"lib": ["ES2018", "DOM"]`). NEVER use `--target=chrome85` (leaves `??=` intact and crashes `85.0.4178.0`).
- **NEVER call ES2020+ runtime APIs in `src/**`**:
  - `replaceChildren(...)` -> use `el.empty()` or `while (el.firstChild) el.removeChild(el.firstChild)`
  - `.at(...)` -> use `arr[arr.length - 1]`
  - `Object.hasOwn(...)` -> use `Object.prototype.hasOwnProperty.call(obj, key)`
  - `.replaceAll(...)` -> use `.replace(/.../g, ...)` or `.split(a).join(b)`
  - `structuredClone(...)` -> use typed shallow/explicit clone helpers
  - `scrollTo({ behavior: "instant" })` -> assign `el.scrollLeft` / `el.scrollTop` directly or `{ behavior: "auto" }`

## 3. Chromium 85 CSS Hard Banlist (`styles/styles.css`)
- **NEVER use in `styles/styles.css`**: `@layer`, `:has(`, `:is(`, `:where(`, `light-dark(`, `inset:`, `overflow-x: clip`, `overflow-y: clip`, `100vw`, `container-type:`.
- Keep `styles/styles.css` completely unlayered. Stamp JS classes (`.rmd-table-headerless`, `.rmd-has-overflow-left`, `.rmd-has-overflow-right`, `.rmd-props-compact`) instead of `:has()`.
- Guard progressive CSS strictly inside `@supports`:
  - `@supports (text-autospace: normal)` (`M2`), `@supports (text-wrap: pretty)` / `(text-wrap: balance)` (`M2`).
  - `@supports (scrollbar-width: thin)` paired with `@supports not (scrollbar-color: auto)` `6px` rounded `::-webkit-scrollbar` fallback (`M6`).

## 4. Obsidian API & Storage Safety Seams
- **Device Storage Isolation (`Seam Lock #6`)**: NEVER call `app.loadLocalStorage` / `app.saveLocalStorage` directly outside `src/storage/device-storage.ts`. Always go through `DeviceStorageAdapter` (`v1.16.x` native API + `<1.8.7` vault-scoped `window.localStorage` key `${appId || vault.getName() || "default"}:readable-md:device-profile`). Toggling E-Ink or `deviceMaxBreakoutWidthPx` MUST leave `data.json` byte-identical.
- **Explicit `0` vs `null` Resolution**: `deviceMaxBreakoutWidthPx === 0` means uncapped; NEVER use `deviceMax || vaultMax` (use `deviceMax !== null ? deviceMax : vaultMax`).
- **`DeferredView` Guard (`v1.7.2–v1.16.x`)**: ALWAYS narrow leaves with `if (leaf.view instanceof MarkdownView)` — NEVER cast based on `getViewType() === "markdown"`.
- **Hard Exclusions**: ALWAYS skip `.bases-view, .bases-table-view`. Skip `.dataview.table-view-table` unless `includeDataviewTables === true` (and NEVER attach T6 sort to Dataview tables).
- **Zero `.md` Mutation (`D-010`)**: Never call `app.vault.modify`, `app.vault.process`, or `editor.replaceRange` on user notes (`<note>.md`). All sort/TSV/collapse/autospace operations are strictly DOM/memory-only; Phase 5 AI annotations write exclusively to `<note>.annotations.md` sidecars (or `<configDir>/plugins/readable-md/annotations/` mirror fallback) with `targetPath !== notePath` hard guard, `*.annotations.md` self-annotation rejection, and physical auto-delete when empty.
- **Deterministic E-Ink Auto-Detect (`Seam Lock #5`)**: Match vendor UA regex `(Onyx|BOOX|Nova\d*|MaxLumi|NoteAir|TabUltra|Palma|GoColor|Poke\d*|Kindle|Kobo|Supernote|Bigme|Hisense|Meebook)` OR `matchMedia("(monochrome)").matches`. NEVER use `prefers-reduced-motion` alone.
