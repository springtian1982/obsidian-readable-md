import type {
  AnnotationIntent,
  DeviceProfile,
  ReadableMdSettings,
} from "./types";

export const DEFAULT_SETTINGS: ReadableMdSettings = {
  version: 1,
  enableSmartTableSizing: true,
  enableNumericAutoAlign: true,
  enableWideTableBreakout: true,
  maxBreakoutWidthPx: 1440,
  paneEdgeGutterPx: 28,
  stickyHeaderMode: "smart",
  tallMatrixRowThreshold: 18,
  stickyFirstColumnOnOverflow: true,
  enableOverflowShadows: true,
  includeDataviewTables: false,
  enableManualColumnResize: true,
  enableReadingViewSort: true,
  enableTableFullscreenModal: true,
  enableWideMermaidBreakout: true,
  enableWideCodeBreakout: false,
  enableCjkAutospaceAndWrap: true,
  enableHeadingRhythm: true,
  compactPropertiesThreshold: 0,
  enableThinScrollbars: true,
  enableAnnotationSuite: true,
  annotationStorageMode: "sidecar-first",
  showAnnotationIndicator: true,
};

export const DEFAULT_DEVICE_PROFILE: DeviceProfile = {
  einkHighContrastMode: "auto",
  deviceBreakoutOverride: "inherit",
  deviceMaxBreakoutWidthPx: null,
};

export const DEVICE_PROFILE_STORAGE_KEY = "readable-md:device-profile";

export const BREAKOUT_MIN_PX = 960;
export const BREAKOUT_MAX_PX = 3200;
export const GUTTER_MIN_PX = 12;
export const GUTTER_MAX_PX = 64;
export const TALL_MATRIX_MIN_ROWS = 10;
export const TALL_MATRIX_MAX_ROWS = 40;
export const PROPS_COMPACT_MIN = 3;
export const PROPS_COMPACT_MAX = 12;
export const SINGLE_COL_CAP_PX = 360;
export const STICKY_FIRST_COL_MAX_PX = 220;
export const RESIZE_HYSTERESIS_PX = 2;
export const MANUAL_COL_MIN_PX = 48;
export const COL_RESIZE_HIT_PX = 12;
export const COL_RESIZE_SORT_SUPPRESS_MS = 250;
export const LP_RESIZER_TOP_CLEARANCE_PX = 8;
export const HEADER_WRAP_THRESHOLD_UNITS = 18;
export const LONG_TOKEN_MIN_LEN = 22;
export const SAMPLE_MAX_ROWS = 60;
export const NUMERIC_MIN_CELLS = 2;
export const NUMERIC_MATCH_RATIO = 0.8;
export const BUNDLE_RAW_BUDGET_BYTES = 176128;
export const BUNDLE_GZIP_BUDGET_BYTES = 51200;
export const BUNDLE_BUDGET_BYTES = BUNDLE_GZIP_BUDGET_BYTES;

export const ANNOTATION_INTENTS: readonly AnnotationIntent[] = [
  "MODIFY",
  "ADD",
  "DELETE",
  "ELABORATE",
  "RESTRUCTURE",
  "QUESTION",
];

export const ANNOTATION_INTENT_LABELS: Record<AnnotationIntent, string> = {
  MODIFY: "修改",
  ADD: "补充",
  DELETE: "删除",
  ELABORATE: "细化",
  RESTRUCTURE: "重构",
  QUESTION: "提问",
};

export const ANNOTATION_INTENT_HINTS: Record<AnnotationIntent, string> = {
  MODIFY: "改写表述、参数或口径",
  ADD: "增补遗漏内容、边界或行列",
  DELETE: "删减冗余或废弃条款",
  ELABORATE: "深化细节、量化指标或举例",
  RESTRUCTURE: "调整章节或图表/表格结构",
  QUESTION: "待核实或方案权衡讨论",
};

export const ANNOTATION_SIDECAR_SUFFIX = ".annotations.md";
export const MIRROR_VAULT_SENTINEL_FILES: readonly [string, string] = [
  "00_最近更新.md",
  "00_目录总览.md",
];
export const ANNOTATION_DRAWER_DESKTOP_MIN_PX = 900;
export const ANNOTATION_DRAWER_WIDTH_PX = 320;

export const CJK_FULLWIDTH_CHAR_RE = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/;

export const EINK_UA_RE =
  /\b(Onyx|BOOX|Nova\d*|MaxLumi|NoteAir|TabUltra|Palma|GoColor|Poke\d*|Kindle|Kobo|Supernote|Bigme|Hisense|Meebook)\b/i;

export const NESTED_BREAKOUT_BLOCKLIST_SELECTOR =
  ".callout, blockquote, li, .hover-popover, .markdown-embed, .canvas-node";

export const HARD_EXCLUDED_TABLE_SELECTOR = ".bases-view, .bases-table-view";

export const DATAVIEW_TABLE_SELECTOR =
  ".dataview.table-view-table, .block-language-dataview";
