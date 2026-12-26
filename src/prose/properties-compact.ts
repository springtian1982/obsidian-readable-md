export function shouldCompactProperties(
  propertyCount: number,
  threshold: number
): boolean {
  return threshold > 0 && propertyCount > threshold;
}

/**
 * M5 Reading View progressive Properties compacting.
 * Strictly ignores CM6 Live Preview (.markdown-source-view) and preserves manual toggles.
 */
export class PropertiesCompactManager {
  private readonly manualToggled = new WeakSet<HTMLElement>();
  private readonly boundContainers = new WeakSet<HTMLElement>();
  private isProgrammaticToggle = false;

  processReadingView(readingRoot: HTMLElement, threshold: number): void {
    const containers = this.collectReadingContainers(readingRoot);
    for (let i = 0; i < containers.length; i++) {
      const container = containers[i];
      if (container.closest(".markdown-source-view")) {
        continue;
      }

      const heading = container.querySelector(
        ".metadata-properties-heading"
      ) as HTMLElement | null;

      if (heading && !this.boundContainers.has(container)) {
        this.boundContainers.add(container);
        heading.addEventListener("click", () => {
          if (!this.isProgrammaticToggle) {
            this.manualToggled.add(container);
          }
        });
      }

      const count = container.querySelectorAll(".metadata-property").length;
      if (!shouldCompactProperties(count, threshold)) {
        container.classList.remove("rmd-props-compact");
        continue;
      }

      if (this.manualToggled.has(container)) {
        continue;
      }

      container.classList.add("rmd-props-compact");
      if (!container.classList.contains("is-collapsed")) {
        if (heading) {
          this.isProgrammaticToggle = true;
          try {
            heading.click();
          } finally {
            this.isProgrammaticToggle = false;
          }
        }
        if (!container.classList.contains("is-collapsed")) {
          container.classList.add("is-collapsed");
          if (heading) {
            heading.classList.add("is-collapsed");
            heading.setAttribute("aria-expanded", "false");
          }
        }
      }
    }
  }

  private collectReadingContainers(root: HTMLElement): HTMLElement[] {
    const out: HTMLElement[] = [];
    if (root.matches(".metadata-container") && root.closest(".markdown-reading-view")) {
      out.push(root);
    }
    const selector = root.matches(".markdown-reading-view")
      ? ".metadata-container"
      : ".markdown-reading-view .metadata-container";
    const found = root.querySelectorAll(selector);
    for (let i = 0; i < found.length; i++) {
      out.push(found[i] as HTMLElement);
    }
    return out;
  }
}
