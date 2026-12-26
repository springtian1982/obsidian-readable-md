import { Modal } from "obsidian";
import type { App } from "obsidian";

const MIN_SCALE = 0.5;
const MAX_SCALE = 3.0;
const SCALE_STEP = 0.15;

function clearNodeChildren(el: HTMLElement): void {
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

function clampScale(value: number): number {
  if (value < MIN_SCALE) return MIN_SCALE;
  if (value > MAX_SCALE) return MAX_SCALE;
  return Number(value.toFixed(2));
}

function parseSvgIntrinsicSize(svg: SVGSVGElement): { w: number; h: number } {
  const vb = svg.getAttribute("viewBox");
  if (vb) {
    const parts = vb.trim().split(/[\s,]+/);
    if (parts.length === 4) {
      const vw = parseFloat(parts[2]);
      const vh = parseFloat(parts[3]);
      if (Number.isFinite(vw) && vw > 0 && Number.isFinite(vh) && vh > 0) {
        return { w: vw, h: vh };
      }
    }
  }
  const attrW = parseFloat(svg.getAttribute("width") || "");
  const attrH = parseFloat(svg.getAttribute("height") || "");
  if (
    Number.isFinite(attrW) &&
    attrW > 0 &&
    Number.isFinite(attrH) &&
    attrH > 0
  ) {
    return { w: attrW, h: attrH };
  }
  const rect =
    typeof svg.getBoundingClientRect === "function"
      ? svg.getBoundingClientRect()
      : null;
  if (rect && rect.width > 0 && rect.height > 0) {
    return { w: rect.width, h: rect.height };
  }
  return { w: 0, h: 0 };
}

/**
 * Reading View Mermaid / SVG click-to-zoom inspection modal (M1).
 * Reuses Seam Lock #1 (.rmd-fullscreen-modal) and disposes all listeners in onClose().
 */
export class DiagramZoomModal extends Modal {
  private readonly sourceSvg: SVGSVGElement;
  private readonly diagramTitle: string;
  private readonly disposers: Array<() => void> = [];
  private scale = 1;
  private translateX = 0;
  private translateY = 0;
  private fitScale = 1;
  private rafId: number | null = null;

  constructor(app: App, sourceSvg: SVGSVGElement, title = "图表检视") {
    super(app);
    this.sourceSvg = sourceSvg;
    this.diagramTitle = title.trim() || "图表检视";
  }

  onOpen(): void {
    const { modalEl, contentEl } = this;
    modalEl.classList.add("rmd-fullscreen-modal", "rmd-mermaid-modal");
    modalEl.style.setProperty("--rmd-modal-target-w", "94vw");
    clearNodeChildren(contentEl);
    contentEl.classList.add("rmd-modal-content");

    const header = document.createElement("div");
    header.className = "rmd-modal-header";

    const titleEl = document.createElement("div");
    titleEl.className = "rmd-modal-title";
    titleEl.textContent = this.diagramTitle;
    header.appendChild(titleEl);

    const actions = document.createElement("div");
    actions.className = "rmd-modal-actions";

    const zoomOutBtn = this.createBtn("−", "缩小图表");
    const readout = document.createElement("span");
    readout.className = "rmd-zoom-readout";
    readout.textContent = "100%";
    const zoomInBtn = this.createBtn("+", "放大图表");
    const fitBtn = this.createBtn("适应窗口", "适应窗口大小");
    fitBtn.classList.add("rmd-modal-btn--text");
    const escHint = document.createElement("span");
    escHint.className = "rmd-esc-hint";
    escHint.textContent = "Esc";
    const closeBtn = this.createBtn("×", "关闭图表检视");

    actions.appendChild(zoomOutBtn);
    actions.appendChild(readout);
    actions.appendChild(zoomInBtn);
    actions.appendChild(fitBtn);
    actions.appendChild(escHint);
    actions.appendChild(closeBtn);
    header.appendChild(actions);

    const stage = document.createElement("div");
    stage.className = "rmd-mermaid-stage";

    const canvas = document.createElement("div");
    canvas.className = "rmd-mermaid-canvas";

    const cloned = this.sourceSvg.cloneNode(true) as SVGSVGElement;
    cloned.classList.remove("rmd-mermaid-zoomable");
    cloned.removeAttribute("role");
    cloned.removeAttribute("tabindex");
    cloned.removeAttribute("aria-label");
    cloned.style.removeProperty("max-width");
    const intrinsic = parseSvgIntrinsicSize(this.sourceSvg);
    if (intrinsic.w > 0 && intrinsic.h > 0) {
      cloned.setAttribute("width", String(Math.round(intrinsic.w)));
      cloned.setAttribute("height", String(Math.round(intrinsic.h)));
    }
    canvas.appendChild(cloned);
    stage.appendChild(canvas);

    contentEl.appendChild(header);
    contentEl.appendChild(stage);

    const applyTransform = (): void => {
      canvas.style.transform = `translate(${Math.round(this.translateX)}px, ${Math.round(this.translateY)}px) scale(${this.scale})`;
      readout.textContent = `${Math.round(this.scale * 100)}%`;
    };

    const computeFitScale = (): number => {
      if (intrinsic.w <= 0 || intrinsic.h <= 0) return 1;
      const stageRect =
        typeof stage.getBoundingClientRect === "function"
          ? stage.getBoundingClientRect()
          : null;
      if (!stageRect || stageRect.width <= 48 || stageRect.height <= 48) {
        return 1;
      }
      const availW = stageRect.width - 48;
      const availH = stageRect.height - 48;
      return clampScale(Math.min(availW / intrinsic.w, availH / intrinsic.h, 1.5));
    };

    const resetFit = (): void => {
      this.fitScale = computeFitScale();
      this.scale = this.fitScale;
      this.translateX = 0;
      this.translateY = 0;
      applyTransform();
    };

    this.listen(zoomOutBtn, "click", () => {
      this.scale = clampScale(this.scale - SCALE_STEP);
      applyTransform();
    });
    this.listen(zoomInBtn, "click", () => {
      this.scale = clampScale(this.scale + SCALE_STEP);
      applyTransform();
    });
    this.listen(fitBtn, "click", resetFit);
    this.listen(closeBtn, "click", () => this.close());
    this.listen(stage, "dblclick", resetFit);

    this.listen(
      stage,
      "wheel",
      (ev: Event) => {
        const wheel = ev as WheelEvent;
        wheel.preventDefault();
        const delta = wheel.deltaY < 0 ? SCALE_STEP : -SCALE_STEP;
        this.scale = clampScale(this.scale + delta);
        applyTransform();
      },
      { passive: false }
    );

    let dragging = false;
    let activePointerId: number | null = null;
    let startX = 0;
    let startY = 0;
    let originX = 0;
    let originY = 0;

    this.listen(stage, "pointerdown", (ev: Event) => {
      const pe = ev as PointerEvent;
      if (pe.button !== 0) return;
      dragging = true;
      activePointerId = pe.pointerId;
      startX = pe.clientX;
      startY = pe.clientY;
      originX = this.translateX;
      originY = this.translateY;
      stage.classList.add("is-dragging");
      canvas.classList.add("is-dragging");
      if (typeof stage.setPointerCapture === "function") {
        try {
          stage.setPointerCapture(pe.pointerId);
        } catch {
          // Ignore capture errors in synthetic test environments.
        }
      }
    });

    this.listen(stage, "pointermove", (ev: Event) => {
      if (!dragging) return;
      const pe = ev as PointerEvent;
      if (activePointerId !== null && pe.pointerId !== activePointerId) return;
      this.translateX = originX + (pe.clientX - startX);
      this.translateY = originY + (pe.clientY - startY);
      applyTransform();
    });

    const stopDrag = (): void => {
      if (!dragging) return;
      dragging = false;
      activePointerId = null;
      stage.classList.remove("is-dragging");
      canvas.classList.remove("is-dragging");
    };
    this.listen(stage, "pointerup", stopDrag);
    this.listen(stage, "pointercancel", stopDrag);

    applyTransform();
    if (typeof requestAnimationFrame === "function") {
      let firedSync = false;
      const id = requestAnimationFrame(() => {
        firedSync = true;
        this.rafId = null;
        resetFit();
      });
      if (!firedSync) {
        this.rafId = id;
      }
    }
  }

  onClose(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    while (this.disposers.length > 0) {
      const dispose = this.disposers.pop();
      if (dispose) dispose();
    }
    clearNodeChildren(this.contentEl);
    this.contentEl.classList.remove("rmd-modal-content");
    this.modalEl.classList.remove("rmd-fullscreen-modal", "rmd-mermaid-modal");
    this.modalEl.style.removeProperty("--rmd-modal-target-w");
  }

  private createBtn(label: string, ariaLabel: string): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rmd-modal-btn";
    btn.textContent = label;
    btn.setAttribute("aria-label", ariaLabel);
    btn.title = ariaLabel;
    return btn;
  }

  private listen(
    el: EventTarget,
    type: string,
    handler: EventListener,
    options?: AddEventListenerOptions
  ): void {
    el.addEventListener(type, handler, options);
    this.disposers.push(() => {
      el.removeEventListener(type, handler, options);
    });
  }
}
