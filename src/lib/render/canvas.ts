import { getDevice, subscribeDevice } from "./device";

/**
 * Keep a canvas's backing store matched to its CSS box, at the pixel ratio
 * this device can afford (and under `maxPixels` if given). `onResize` runs
 * once straight away and then whenever the size or the device profile changes.
 * Returns the cleanup.
 */
export function fitCanvas(
  canvas: HTMLCanvasElement,
  onResize: (width: number, height: number, pixelRatio: number) => void,
  { maxPixels = Infinity, scale = 1 }: { maxPixels?: number; scale?: number } = {},
) {
  let lastRatio = 0;
  function fit() {
    const { clientWidth, clientHeight } = canvas;
    if (clientWidth < 1 || clientHeight < 1) return;
    let ratio = getDevice().maxPixelRatio * scale;
    const pixels = clientWidth * clientHeight * ratio * ratio;
    if (pixels > maxPixels) ratio *= Math.sqrt(maxPixels / pixels);
    const width = Math.max(1, Math.round(clientWidth * ratio));
    const height = Math.max(1, Math.round(clientHeight * ratio));
    if (canvas.width === width && canvas.height === height && ratio === lastRatio) return;
    lastRatio = ratio;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    onResize(width, height, ratio);
  }

  const observer = new ResizeObserver(fit);
  observer.observe(canvas);
  const unsubscribe = subscribeDevice(fit);
  try {
    fit();
  } catch (error) {
    observer.disconnect();
    unsubscribe();
    throw error;
  }
  return () => {
    observer.disconnect();
    unsubscribe();
  };
}

/** Report whether `element` is on screen, so off-screen scenes can stop drawing. Returns the cleanup. */
export function watchVisibility(element: Element, onChange: (visible: boolean) => void) {
  const observer = new IntersectionObserver((entries) => {
    const entry = entries.at(-1);
    if (entry) onChange(entry.isIntersecting);
  });
  observer.observe(element);
  return () => observer.disconnect();
}

/**
 * Why `getContext("webgl2")` would fail here. "blocked" is the common case on
 * a machine that worked yesterday: the browser switched hardware acceleration
 * off after GPU crashes, which a restart usually fixes.
 */
export function diagnoseWebGL2(): "ok" | "unsupported" | "blocked" {
  if (typeof WebGL2RenderingContext === "undefined") return "unsupported";
  try {
    const probe = document.createElement("canvas").getContext("webgl2");
    if (!probe) return "blocked";
    // Release immediately: probing must not itself hold a context slot.
    probe.getExtension("WEBGL_lose_context")?.loseContext();
    return "ok";
  } catch {
    return "blocked";
  }
}
