import {
  BREAKOUT_MAX_PX,
  BREAKOUT_MIN_PX,
  DEFAULT_DEVICE_PROFILE,
  DEFAULT_SETTINGS,
  GUTTER_MAX_PX,
  GUTTER_MIN_PX,
  PROPS_COMPACT_MAX,
  PROPS_COMPACT_MIN,
  TALL_MATRIX_MAX_ROWS,
  TALL_MATRIX_MIN_ROWS,
} from "../constants";
import type {
  AnnotationStorageMode,
  DeviceBreakoutOverride,
  DeviceProfile,
  EffectiveConfig,
  EinkMode,
  ReadableMdSettings,
  StickyHeaderMode,
} from "../types";

const VALID_STICKY_MODES: readonly StickyHeaderMode[] = ["off", "smart", "always"];
const VALID_EINK_MODES: readonly EinkMode[] = ["auto", "on", "off"];
const VALID_DEVICE_BREAKOUT_OVERRIDES: readonly DeviceBreakoutOverride[] = [
  "inherit",
  "force-off",
  "force-on",
];
const VALID_ANNOTATION_STORAGE_MODES: readonly AnnotationStorageMode[] = [
  "sidecar-first",
  "plugin-dir",
];

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function hasOwnProp(obj: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function pickBoolean(
  obj: Record<string, unknown>,
  key: string,
  fallback: boolean
): boolean {
  if (!hasOwnProp(obj, key)) {
    return fallback;
  }
  const value = obj[key];
  return typeof value === "boolean" ? value : fallback;
}

function pickEnum<T extends string>(
  obj: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
  fallback: T
): T {
  if (!hasOwnProp(obj, key)) {
    return fallback;
  }
  const value = obj[key];
  return typeof value === "string" && allowed.indexOf(value as T) !== -1
    ? (value as T)
    : fallback;
}

export function clampInt(
  val: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  if (typeof val !== "number" || !Number.isFinite(val)) {
    return fallback;
  }
  const rounded = Math.round(val);
  if (rounded < min) {
    return min;
  }
  if (rounded > max) {
    return max;
  }
  return rounded;
}

export function sanitizeBreakoutCap(val: unknown, fallback: number): number {
  if (val === 0) {
    return 0;
  }
  if (typeof val === "number" && Number.isFinite(val) && val > 0) {
    return clampInt(val, BREAKOUT_MIN_PX, BREAKOUT_MAX_PX, fallback);
  }
  return fallback;
}

export function sanitizeNullableBreakoutCap(val: unknown): number | null {
  if (val === null || val === undefined || val === "") {
    return null;
  }
  if (val === 0 || val === "0") {
    return 0;
  }
  if (typeof val === "number") {
    if (!Number.isFinite(val) || val < 0) {
      return null;
    }
    return clampInt(val, BREAKOUT_MIN_PX, BREAKOUT_MAX_PX, BREAKOUT_MIN_PX);
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) {
      return null;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return null;
    }
    if (parsed === 0) {
      return 0;
    }
    return clampInt(parsed, BREAKOUT_MIN_PX, BREAKOUT_MAX_PX, BREAKOUT_MIN_PX);
  }
  return null;
}

function sanitizeCompactPropertiesThreshold(
  val: unknown,
  fallback: number
): number {
  if (val === 0) {
    return 0;
  }
  if (typeof val === "number" && Number.isFinite(val) && val > 0) {
    return clampInt(val, PROPS_COMPACT_MIN, PROPS_COMPACT_MAX, fallback);
  }
  return fallback;
}

export function mergeSettings(raw: unknown): ReadableMdSettings {
  if (!isRecord(raw)) {
    return { ...DEFAULT_SETTINGS };
  }

  const version =
    hasOwnProp(raw, "version") &&
    typeof raw.version === "number" &&
    Number.isFinite(raw.version) &&
    raw.version >= 1
      ? Math.round(raw.version)
      : DEFAULT_SETTINGS.version;

  return {
    version,
    enableSmartTableSizing: pickBoolean(
      raw,
      "enableSmartTableSizing",
      DEFAULT_SETTINGS.enableSmartTableSizing
    ),
    enableNumericAutoAlign: pickBoolean(
      raw,
      "enableNumericAutoAlign",
      DEFAULT_SETTINGS.enableNumericAutoAlign
    ),
    enableWideTableBreakout: pickBoolean(
      raw,
      "enableWideTableBreakout",
      DEFAULT_SETTINGS.enableWideTableBreakout
    ),
    maxBreakoutWidthPx: hasOwnProp(raw, "maxBreakoutWidthPx")
      ? sanitizeBreakoutCap(
          raw.maxBreakoutWidthPx,
          DEFAULT_SETTINGS.maxBreakoutWidthPx
        )
      : DEFAULT_SETTINGS.maxBreakoutWidthPx,
    paneEdgeGutterPx: hasOwnProp(raw, "paneEdgeGutterPx")
      ? clampInt(
          raw.paneEdgeGutterPx,
          GUTTER_MIN_PX,
          GUTTER_MAX_PX,
          DEFAULT_SETTINGS.paneEdgeGutterPx
        )
      : DEFAULT_SETTINGS.paneEdgeGutterPx,
    stickyHeaderMode: pickEnum(
      raw,
      "stickyHeaderMode",
      VALID_STICKY_MODES,
      DEFAULT_SETTINGS.stickyHeaderMode
    ),
    tallMatrixRowThreshold: hasOwnProp(raw, "tallMatrixRowThreshold")
      ? clampInt(
          raw.tallMatrixRowThreshold,
          TALL_MATRIX_MIN_ROWS,
          TALL_MATRIX_MAX_ROWS,
          DEFAULT_SETTINGS.tallMatrixRowThreshold
        )
      : DEFAULT_SETTINGS.tallMatrixRowThreshold,
    stickyFirstColumnOnOverflow: pickBoolean(
      raw,
      "stickyFirstColumnOnOverflow",
      DEFAULT_SETTINGS.stickyFirstColumnOnOverflow
    ),
    enableOverflowShadows: pickBoolean(
      raw,
      "enableOverflowShadows",
      DEFAULT_SETTINGS.enableOverflowShadows
    ),
    includeDataviewTables: pickBoolean(
      raw,
      "includeDataviewTables",
      DEFAULT_SETTINGS.includeDataviewTables
    ),
    enableManualColumnResize: pickBoolean(
      raw,
      "enableManualColumnResize",
      DEFAULT_SETTINGS.enableManualColumnResize
    ),
    enableReadingViewSort: pickBoolean(
      raw,
      "enableReadingViewSort",
      DEFAULT_SETTINGS.enableReadingViewSort
    ),
    enableTableFullscreenModal: pickBoolean(
      raw,
      "enableTableFullscreenModal",
      DEFAULT_SETTINGS.enableTableFullscreenModal
    ),
    enableWideMermaidBreakout: pickBoolean(
      raw,
      "enableWideMermaidBreakout",
      DEFAULT_SETTINGS.enableWideMermaidBreakout
    ),
    enableWideCodeBreakout: pickBoolean(
      raw,
      "enableWideCodeBreakout",
      DEFAULT_SETTINGS.enableWideCodeBreakout
    ),
    enableCjkAutospaceAndWrap: pickBoolean(
      raw,
      "enableCjkAutospaceAndWrap",
      DEFAULT_SETTINGS.enableCjkAutospaceAndWrap
    ),
    enableHeadingRhythm: pickBoolean(
      raw,
      "enableHeadingRhythm",
      DEFAULT_SETTINGS.enableHeadingRhythm
    ),
    compactPropertiesThreshold: hasOwnProp(raw, "compactPropertiesThreshold")
      ? sanitizeCompactPropertiesThreshold(
          raw.compactPropertiesThreshold,
          DEFAULT_SETTINGS.compactPropertiesThreshold
        )
      : DEFAULT_SETTINGS.compactPropertiesThreshold,
    enableThinScrollbars: pickBoolean(
      raw,
      "enableThinScrollbars",
      DEFAULT_SETTINGS.enableThinScrollbars
    ),
    enableAnnotationSuite: pickBoolean(
      raw,
      "enableAnnotationSuite",
      DEFAULT_SETTINGS.enableAnnotationSuite
    ),
    annotationStorageMode: pickEnum(
      raw,
      "annotationStorageMode",
      VALID_ANNOTATION_STORAGE_MODES,
      DEFAULT_SETTINGS.annotationStorageMode
    ),
    showAnnotationIndicator: pickBoolean(
      raw,
      "showAnnotationIndicator",
      DEFAULT_SETTINGS.showAnnotationIndicator
    ),
  };
}

export function mergeDeviceProfile(raw: unknown): DeviceProfile {
  if (!isRecord(raw)) {
    return { ...DEFAULT_DEVICE_PROFILE };
  }

  return {
    einkHighContrastMode: pickEnum(
      raw,
      "einkHighContrastMode",
      VALID_EINK_MODES,
      DEFAULT_DEVICE_PROFILE.einkHighContrastMode
    ),
    deviceBreakoutOverride: pickEnum(
      raw,
      "deviceBreakoutOverride",
      VALID_DEVICE_BREAKOUT_OVERRIDES,
      DEFAULT_DEVICE_PROFILE.deviceBreakoutOverride
    ),
    deviceMaxBreakoutWidthPx: hasOwnProp(raw, "deviceMaxBreakoutWidthPx")
      ? sanitizeNullableBreakoutCap(raw.deviceMaxBreakoutWidthPx)
      : DEFAULT_DEVICE_PROFILE.deviceMaxBreakoutWidthPx,
  };
}

export function resolveEffectiveConfig(
  settings: ReadableMdSettings,
  device: DeviceProfile,
  einkAutoDetected: boolean
): EffectiveConfig {
  const einkActive =
    device.einkHighContrastMode === "on"
      ? true
      : device.einkHighContrastMode === "off"
        ? false
        : einkAutoDetected;

  const breakoutEnabled =
    device.deviceBreakoutOverride === "force-on"
      ? true
      : device.deviceBreakoutOverride === "force-off"
        ? false
        : settings.enableWideTableBreakout;

  // L-007: strict !== null preserves explicit 0 (uncapped) instead of treating 0 as falsy
  const effectiveMaxBreakoutWidthPx =
    device.deviceMaxBreakoutWidthPx !== null
      ? device.deviceMaxBreakoutWidthPx
      : settings.maxBreakoutWidthPx;

  return {
    settings,
    device,
    einkActive,
    breakoutEnabled,
    effectiveMaxBreakoutWidthPx,
  };
}
