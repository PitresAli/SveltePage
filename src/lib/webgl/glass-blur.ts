/**
 * Separable Gaussian blur stage for the liquid glass pipeline.
 *
 * Owns everything blur-related so glass renderers stay lean: pass setup,
 * quality scaling, the mount ramp (sharp → slider value), per-frame kernel
 * management, the vBlur → hBlur execution, low-quality framebuffer suspension,
 * and the settled/snap helpers used to let the ticker sleep.
 */
import type { Quality } from "@/lib/render/device";
import { computeGaussianKernel } from "./gaussian-kernel";
import type { MultiPassRenderer } from "./multi-pass-renderer";
import { blurHShader, blurVShader, vertexShader } from "./shaders";

/** Pass names used by the blur stage. Pass to `renderer.resize()` to suspend them. */
export const BLUR_PASSES: ReadonlySet<string> = new Set(["vBlur", "hBlur"]);

/** Hard clamp for the animated blur radius (matches the shader's budget). */
export const BLUR_MAX = 64;

/** Blur easing per frame toward the target radius. */
const BLUR_EASE = 0.07;

/** Snap threshold in logical pixels; below this the display value is exact. */
const BLUR_SNAP_EPSILON = 0.05;

/** Scale the raw blur radius by quality tier. */
export function resolveBlurRadius(blurRadius: number, quality: Quality) {
  if (quality === "low") return Math.min(blurRadius, 8);
  if (quality === "medium") return Math.min(blurRadius, 16);
  return blurRadius;
}

/** Per-instance blur state. One per glass surface. */
export type BlurState = {
  /** Animated radius. Starts sharp so fresh mounts ramp in. */
  display: number;
  /** Cached Gaussian kernel for the current quantised radius. */
  weights: Float32Array | null;
};

export const createBlurState = (): BlurState => ({ display: 0, weights: null });

/** Reset the ramp so the next frames ease from sharp again. */
export function resetBlur(state: BlurState) {
  state.display = 0;
  state.weights = null;
}

/** Register the vBlur → hBlur passes on a renderer. */
export function setupBlurPasses(renderer: MultiPassRenderer) {
  renderer.addPass("vBlur", vertexShader, blurVShader);
  renderer.addPass("hBlur", vertexShader, blurHShader);
}

/** Whether the blur framebuffers should be suspended (shrunk to 1x1). */
export const isBlurSuspended = (quality: Quality) => quality === "low";

const clampTarget = (targetRadius: number) => Math.min(Math.max(targetRadius, 0), BLUR_MAX);

/**
 * Run one frame of the blur stage: ease the animated radius, refresh the
 * kernel if the quantised radius moved, and execute vBlur → hBlur. At low
 * quality the blur passes are skipped and the source is returned.
 *
 * Returns the texture to feed the main pass (`u_blurred`).
 */
export function renderGlassBlur(
  renderer: MultiPassRenderer,
  state: BlurState,
  sourceTexture: WebGLTexture,
  resolution: readonly [number, number],
  targetRadius: number,
  renderScale: number,
  quality: Quality,
) {
  const gl = renderer.gl;
  const target = clampTarget(targetRadius);

  // Ease from sharp up to the slider value (tracks both directions).
  state.display += (target - state.display) * BLUR_EASE;
  if (Math.abs(target - state.display) < BLUR_SNAP_EPSILON) state.display = target;

  // Radius in canvas pixels, tracking the backing-store downscale.
  const radius = Math.max(1, Math.round(state.display * renderScale));
  if (state.weights?.length !== radius + 1) state.weights = computeGaussianKernel(radius);

  if (quality === "low") return sourceTexture;

  const vBlur = renderer.getPass("vBlur");
  gl.useProgram(vBlur.program);
  vBlur.setUniform("u_source", sourceTexture, 0);
  vBlur.setUniform("u_resolution", resolution);
  vBlur.setUniformInt("u_blurRadius", radius);
  vBlur.setUniform("u_blurWeights", state.weights);
  vBlur.render();

  const hBlur = renderer.getPass("hBlur");
  gl.useProgram(hBlur.program);
  hBlur.setUniform("u_source", vBlur.getOutputTexture(), 0);
  hBlur.setUniform("u_resolution", resolution);
  hBlur.setUniformInt("u_blurRadius", radius);
  hBlur.setUniform("u_blurWeights", state.weights);
  hBlur.render();

  return hBlur.getOutputTexture() ?? sourceTexture;
}

/** True once the animated radius has converged on the target. */
export const isBlurSettled = (state: BlurState, targetRadius: number) =>
  Math.abs(state.display - clampTarget(targetRadius)) < BLUR_SNAP_EPSILON;

/** Snap the animated radius exactly onto the target (when the ticker sleeps). */
export function snapBlur(state: BlurState, targetRadius: number) {
  state.display = clampTarget(targetRadius);
}
