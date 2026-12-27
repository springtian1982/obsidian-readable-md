import { Modal } from "obsidian";
import type { App } from "obsidian";

const MIN_SCALE = 0.15;
const MAX_SCALE = 6.0;
const ZOOM_FACTOR = 1.25;
const WHEEL_ZOOM_FACTOR = 1.15;
const PAN_STEP_PX = 60;
const PX_ONLY_RE = /^\s*(\d+(?:\.\d+)?)\s*(?:px)?\s*$/i;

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

function parsePositivePx(raw: string | null | undefined): number {
  if (!raw) return 0;
  const match = PX_ONLY_RE.exec(raw);
  if (!match) return 0;
  const val = Number(match[1]);
  return Number.isFinite(val) && val > 0 ? val : 0;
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
  const attrW = parsePositivePx(svg.getAttribute("width"));
  const attrH = parsePositivePx(svg.getAttribute("height"));
  if (attrW > 0 && attrH > 0) {
    return { w: attrW, h: attrH };
  }
  if (typeof svg.getBBox === "function") {
    try {
      const bbox = svg.getBBox();
      if (bbox && bbox.width > 0 && bbox.height > 0) {
        return { w: bbox.width, h: bbox.height };
      }
    } catch {
      // Hidden or detached SVGs may throw on getBBox().
    }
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
    const actualBtn = this.createBtn("1:1", "实际大小 (100%)");
    actualBtn.classList.add("rmd-modal-btn--text");
    const fitBtn = this.createBtn("适应窗口", "适应窗口大小");
    fitBtn.classList.add("rmd-modal-btn--text");
    const escHint = document.createElement("span");
    escHint.className = "rmd-esc-hint";
    escHint.textContent = "Esc";
    const closeBtn = this.createBtn("×", "关闭图表检视");

    actions.appendChild(zoomOutBtn);
    actions.appendChild(readout);
    actions.appendChild(zoomInBtn);
    actions.appendChild(actualBtn);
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
    if (cloned.style.width && cloned.style.width.indexOf("%") >= 0) {
      cloned.style.removeProperty("width");
    }
    if (cloned.style.height && cloned.style.height.indexOf("%") >= 0) {
      cloned.style.removeProperty("height");
    }
    const intrinsic = parseSvgIntrinsicSize(this.sourceSvg);
    if (intrinsic.w > 0 && intrinsic.h > 0) {
      const rw = `${Math.round(intrinsic.w)}`;
      const rh = `${Math.round(intrinsic.h)}`;
      cloned.setAttribute("width", rw);
      cloned.setAttribute("height", rh);
      cloned.style.width = `${rw}px`;
      cloned.style.height = `${rh}px`;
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

    const resetActual = (): void => {
      this.scale = 1;
      this.translateX = 0;
      this.translateY = 0;
      applyTransform();
    };

    const stepZoom = (dir: 1 | -1): void => {
      this.scale = clampScale(
        this.scale * (dir > 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR)
      );
      applyTransform();
    };

    this.listen(zoomOutBtn, "click", () => stepZoom(-1));
    this.listen(zoomInBtn, "click", () => stepZoom(1));
    this.listen(actualBtn, "click", resetActual);
    this.listen(fitBtn, "click", resetFit);
    this.listen(closeBtn, "click", () => this.close());
    this.listen(stage, "dblclick", resetFit);

    this.listen(
      stage,
      "wheel",
      (ev: Event) => {
        const wheel = ev as WheelEvent;
        wheel.preventDefault();
        const oldScale = this.scale;
        const factor =
          wheel.deltaY < 0 ? WHEEL_ZOOM_FACTOR : 1 / WHEEL_ZOOM_FACTOR;
        const newScale = clampScale(oldScale * factor);
        if (newScale !== oldScale) {
          const sr =
            typeof stage.getBoundingClientRect === "function"
              ? stage.getBoundingClientRect()
              : null;
          if (sr && sr.width > 0 && sr.height > 0) {
            const px = wheel.clientX - (sr.left + sr.width / 2);
            const py = wheel.clientY - (sr.top + sr.height / 2);
            const ratio = newScale / oldScale;
            this.translateX = px - (px - this.translateX) * ratio;
            this.translateY = py - (py - this.translateY) * ratio;
          }
          this.scale = newScale;
          applyTransform();
        }
      },
      { passive: false }
    );

    this.listen(document, "keydown", (ev: Event) => {
      const ke = ev as KeyboardEvent;
      if (ke.ctrlKey || ke.metaKey || ke.altKey) return;
      const tgt = ke.target as HTMLElement | null;
      if (
        tgt &&
        (tgt.tagName === "INPUT" ||
          tgt.tagName === "TEXTAREA" ||
          tgt.tagName === "SELECT")
      ) {
        return;
      }
      if (ke.key === "+" || ke.key === "=") {
        ke.preventDefault();
        stepZoom(1);
      } else if (ke.key === "-" || ke.key === "_") {
        ke.preventDefault();
        stepZoom(-1);
      } else if (ke.key === "1") {
        ke.preventDefault();
        resetActual();
      } else if (ke.key === "0") {
        ke.preventDefault();
        resetFit();
      } else if (ke.key === "ArrowLeft") {
        ke.preventDefault();
        this.translateX += PAN_STEP_PX;
        applyTransform();
      } else if (ke.key === "ArrowRight") {
        ke.preventDefault();
        this.translateX -= PAN_STEP_PX;
        applyTransform();
      } else if (ke.key === "ArrowUp") {
        ke.preventDefault();
        this.translateY += PAN_STEP_PX;
        applyTransform();
      } else if (ke.key === "ArrowDown") {
        ke.preventDefault();
        this.translateY -= PAN_STEP_PX;
        applyTransform();
      }
    });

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
