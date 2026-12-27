export type StickyHeaderMode = "off" | "smart" | "always";
export type EinkMode = "auto" | "on" | "off";
export type DeviceBreakoutOverride = "inherit" | "force-off" | "force-on";
export type ColumnTier = 1 | 2 | 3 | 4;
export type CellWrapClass = "" | "rmd-col-compact" | "rmd-col-short";
export type ScrollBranchMode = "none" | "scroll-x" | "scroll-2d";
export type PipelineMode = "reading" | "live-preview";
export type SortDirection = "none" | "asc" | "desc";
export type NoteBreakoutOverride = "none" | "no-breakout" | "table-full";
export type AnnotationIntent =
  | "MODIFY"
  | "ADD"
  | "DELETE"
  | "ELABORATE"
  | "RESTRUCTURE"
  | "QUESTION";
export type AnnotationStorageMode = "sidecar-first" | "plugin-dir";
export type AnnotationTargetKind =
  | "text"
  | "table-cell"
  | "mermaid-node"
  | "mermaid-diagram";
export type AnnotationStorageRoute = "sidecar" | "plugin-dir";
export type AnnotationStorageReason =
  | "default-sidecar"
  | "mirror-vault-detected"
  | "user-setting-plugin-dir"
  | "write-permission-fallback";

/** Cross-device synced configuration stored in .obsidian/plugins/readable-md/data.json (22 keys + version) */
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
  enableManualColumnResize: boolean;
  enableReadingViewSort: boolean;
  enableTableFullscreenModal: boolean;
  enableWideMermaidBreakout: boolean;
  enableWideCodeBreakout: boolean;
  enableCjkAutospaceAndWrap: boolean;
  enableHeadingRhythm: boolean;
  compactPropertiesThreshold: number;
  enableThinScrollbars: boolean;
  enableAnnotationSuite: boolean;
  annotationStorageMode: AnnotationStorageMode;
  showAnnotationIndicator: boolean;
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
  noteOverride: NoteBreakoutOverride;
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

export interface ColumnResizeSnapshot {
  colWidthsPx: number[];
  tableOuterWidthPx: number;
}

export interface AdjacentColumnResizeResult {
  seamIndex: number;
  clampedDx: number;
  nextWidthsPx: number[];
  leftWidthPx: number;
  rightWidthPx: number;
  tableOuterWidthPx: number;
}

export interface ManualResizeState {
  colCount: number;
  colWidthsPx: number[];
  tableOuterWidthPx: number;
}

export interface LpSeamHandlePosition {
  seamIndex: number;
  leftPx: number;
  topPx: number;
  heightPx: number;
  visible: boolean;
}

export interface ColumnResizerCallbacks {
  onStickyCol0Resize?: (widthPx: number) => void;
  onDragEnd?: () => void;
  onReset?: () => void;
  onBeforeOverlayMutate?: () => void;
  onAfterOverlayMutate?: () => void;
}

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

export interface DeviceStorageAdapter {
  load(): DeviceProfile;
  save(profile: DeviceProfile): void;
  clear(): void;
  readonly storageBackend:
    | "obsidian-app-localstorage"
    | "window-localstorage-fallback"
    | "memory-fallback";
}

/** Narrow runtime-compat shape for Obsidian v1.5.x-v1.8.6 (fallback) through v1.16.x (native vault localStorage) */
export interface ObsidianAppStorageHost {
  appId?: string;
  vault?: { getName?: () => string };
  loadLocalStorage?(key: string): unknown;
  saveLocalStorage?(key: string, data: unknown | null): void;
}

export interface AnnotationItem {
  index: number;
  intent: AnnotationIntent;
  lineStart: number;
  lineEnd: number;
  sectionPath: string;
  targetKind: AnnotationTargetKind;
  tableRowLabel?: string;
  tableColHeader?: string;
  mermaidNodeLabel?: string;
  quote: string;
  comment: string;
}

export interface AnnotationDocument {
  notePath: string;
  items: AnnotationItem[];
}

export interface AnnotationAnchorHint {
  selectedText: string;
  targetKind: AnnotationTargetKind;
  blockLineStart?: number;
  blockLineEnd?: number;
  explicitLineStart?: number;
  explicitLineEnd?: number;
  tableRowLabel?: string;
  tableColHeader?: string;
  tableRowIndex?: number;
  mermaidNodeLabel?: string;
  nearestHeadingText?: string;
}

export interface ResolvedAnnotationAnchor {
  lineStart: number;
  lineEnd: number;
  sectionPath: string;
  targetKind: AnnotationTargetKind;
  tableRowLabel?: string;
  tableColHeader?: string;
  mermaidNodeLabel?: string;
  quote: string;
}

export interface ResolvedAnnotationStorage {
  notePath: string;
  targetPath: string;
  route: AnnotationStorageRoute;
  reason: AnnotationStorageReason;
}

export interface AnnotationVaultAdapter {
  exists(normalizedPath: string): Promise<boolean>;
  read(normalizedPath: string): Promise<string>;
  write(normalizedPath: string, data: string): Promise<void>;
  mkdir(normalizedPath: string): Promise<void>;
  remove(normalizedPath: string): Promise<void>;
}

export interface AnnotationVaultHost {
  configDir?: string;
  adapter?: AnnotationVaultAdapter;
}
