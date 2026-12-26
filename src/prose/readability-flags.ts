import { EINK_UA_RE } from "../constants";
import type { EffectiveConfig, EinkDetectionEnv } from "../types";

export const READABILITY_BODY_CLASSES: readonly string[] = [
  "rmd-cjk-autospace",
  "rmd-heading-rhythm",
  "rmd-eink-mode",
  "rmd-thin-scrollbars",
];

/**
 * Deterministic E-Ink hardware detection (Seam Lock #5 / L-005).
 * Matches explicit E-Ink vendor UA tokens OR matchMedia("(monochrome)").
 * NEVER uses prefers-reduced-motion alone.
 */
export function detectEinkDevice(env?: EinkDetectionEnv): boolean {
  const resolved: EinkDetectionEnv = env || {
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
    matchMedia:
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia.bind(window)
        : undefined,
  };

  if (resolved.userAgent && EINK_UA_RE.test(resolved.userAgent)) {
    return true;
  }

  if (typeof resolved.matchMedia === "function") {
    try {
      return Boolean(resolved.matchMedia("(monochrome)").matches);
    } catch {
      return false;
    }
  }

  return false;
}

export class ReadabilityFlagsManager {
  private readonly targetBody: HTMLElement | null;

  constructor(targetBody?: HTMLElement | null) {
    this.targetBody =
      targetBody !== undefined
        ? targetBody
        : typeof document !== "undefined"
          ? document.body
          : null;
  }

  apply(config: EffectiveConfig): void {
    if (!this.targetBody) return;
    const cl = this.targetBody.classList;
    cl.toggle("rmd-cjk-autospace", config.settings.enableCjkAutospaceAndWrap);
    cl.toggle("rmd-heading-rhythm", config.settings.enableHeadingRhythm);
    cl.toggle("rmd-eink-mode", config.einkActive);
    cl.toggle("rmd-thin-scrollbars", config.settings.enableThinScrollbars);
  }

  clear(): void {
    if (!this.targetBody) return;
    const cl = this.targetBody.classList;
    for (let i = 0; i < READABILITY_BODY_CLASSES.length; i++) {
      cl.remove(READABILITY_BODY_CLASSES[i]);
    }
  }
}
