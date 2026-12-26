import * as fs from "node:fs";
import * as path from "node:path";

/**
 * Capture a high-DPI clipped screenshot of a dense region and return
 * bounding-box and computed-style metrics for quantitative assertions.
 */
export async function captureDenseCrop(
  page,
  target,
  outPath,
  paddingPx = 12,
  scrollState = null
) {
  if (scrollState && scrollState.selector) {
    await page.evaluate(
      ({ selector, scrollTop, scrollLeft }) => {
        const scroller = document.querySelector(selector);
        if (!scroller) return;
        if (typeof scrollTop === "number") scroller.scrollTop = scrollTop;
        if (typeof scrollLeft === "number") scroller.scrollLeft = scrollLeft;
        scroller.dispatchEvent(new Event("scroll"));
      },
      scrollState
    );
  }

  let rect = null;
  let computed = null;
  const viewport = page.viewportSize() || { width: 1440, height: 900 };

  if (typeof target === "string") {
    const loc = page.locator(target).first();
    await loc.scrollIntoViewIfNeeded();
    rect = await loc.boundingBox();
    computed = await loc.evaluate((el) => {
      const cs = window.getComputedStyle(el);
      return {
        display: cs.display,
        position: cs.position,
        overflow: cs.overflow,
        overflowX: cs.overflowX,
        overflowY: cs.overflowY,
        backgroundColor: cs.backgroundColor,
        color: cs.color,
        borderTopColor: cs.borderTopColor,
        borderTopWidth: cs.borderTopWidth,
        boxShadow: cs.boxShadow,
        transitionDuration: cs.transitionDuration,
        opacity: cs.opacity,
        zIndex: cs.zIndex,
      };
    });
  } else if (target && typeof target.x === "number") {
    rect = target;
  }

  if (!rect || rect.width <= 0 || rect.height <= 0) {
    throw new Error("captureDenseCrop: target has empty bounding box");
  }

  const clipX = Math.max(0, Math.floor(rect.x - paddingPx));
  const clipY = Math.max(0, Math.floor(rect.y - paddingPx));
  const clipW = Math.min(
    viewport.width - clipX,
    Math.ceil(rect.width + paddingPx * 2)
  );
  const clipH = Math.min(
    viewport.height - clipY,
    Math.ceil(rect.height + paddingPx * 2)
  );

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await page.screenshot({
    path: outPath,
    clip: { x: clipX, y: clipY, width: Math.max(1, clipW), height: Math.max(1, clipH) },
  });

  return {
    outPath,
    rect,
    clip: { x: clipX, y: clipY, width: clipW, height: clipH },
    computed,
  };
}
