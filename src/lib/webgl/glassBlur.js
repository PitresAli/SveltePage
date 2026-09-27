/**
 * Separable Gaussian blur stage for the liquid glass pipeline.
 *
 * Owns everything blur-related so renderers like LiquidGlass stay lean:
 * pass setup, quality scaling, mount ramp (sharp → slider value), per-frame
 * kernel management, the vBlur → hBlur two-pass execution, low-quality
 * framebuffer suspension, and the settled/snap helpers for ticker convergence.
 */

import { vertexShader, blurVShader, blurHShader } from "./shaders.js";
import { computeGaussianKernel } from "./gaussianKernel.js";

/** Pass names consumed by the blur stage. Pass to renderer.resize() to suspend. */
export const BLUR_PASSES = new Set(["vBlur", "hBlur"]);

/** Hard clamp for the animated blur radius (matches the shader's budget). */
export const BLUR_MAX = 64;

/** Blur easing per frame toward the target radius. */
const BLUR_EASE = 0.07;

/** Snap threshold in logical pixels — below this the display value is exact. */
const BLUR_SNAP_EPSILON = 0.05;

/**
 * Scale the raw blur radius by quality tier.
 * @param {number} blurRadius
 * @param {"high"|"medium"|"low"|string} resolvedQuality
 */
export function resolveBlurRadius(blurRadius, resolvedQuality) {
    if (resolvedQuality === "low") return Math.min(blurRadius, 8);
    if (resolvedQuality === "medium") return Math.min(blurRadius, 16);
    return blurRadius;
}

/**
 * Per-instance blur state. One per glass surface.
 */
export function createBlurState() {
    return {
        /** Animated radius — starts sharp so fresh mounts ramp in. */
        display: 0,
        /** Cached Gaussian kernel for the current quantized radius. */
        weights: null,
        /** Last applied low-quality suspension flag (null = never applied). */
        suspended: null,
    };
}

/** Reset the ramp so the next frames ease from sharp again. */
export function resetBlur(state) {
    state.display = 0;
    state.weights = null;
}

/** Register the vBlur → hBlur passes on a MultiPassRenderer. */
export function setupBlurPasses(renderer) {
    renderer.addPass("vBlur", vertexShader, blurVShader, false);
    renderer.addPass("hBlur", vertexShader, blurHShader, false);
}

/** Whether the blur framebuffers should be suspended (shrunk to 1x1). */
export function isBlurSuspended(resolvedQuality) {
    return resolvedQuality === "low";
}

/**
 * Apply the suspension flag after a canvas resize.
 * Call after renderer.resize(); records the flag on the state.
 */
export function markBlurSuspension(state, resolvedQuality) {
    state.suspended = isBlurSuspended(resolvedQuality);
}

function clampTarget(targetRadius) {
    return Math.min(Math.max(targetRadius, 0), BLUR_MAX);
}

/**
 * Run one frame of the blur stage: ease the animated radius, refresh the
 * kernel if the quantized radius moved, and execute vBlur → hBlur.
 * At low quality the blur passes are skipped and the source is returned.
 *
 * @returns the texture to feed the main pass (`u_blurred`).
 */
export function renderGlassBlur(
    gl,
    renderer,
    state,
    sourceTexture,
    resolution,
    targetRadius,
    renderScale,
    resolvedQuality,
) {
    const target = clampTarget(targetRadius);

    // Ease from sharp up to the slider value (tracks both directions).
    state.display += (target - state.display) * BLUR_EASE;
    if (Math.abs(target - state.display) < BLUR_SNAP_EPSILON) state.display = target;

    // Radius in canvas pixels, tracking the backing-store downscale.
    const curRadius = Math.max(1, Math.round(state.display * renderScale));
    if (!state.weights || state.weights.length !== curRadius + 1) {
        state.weights = computeGaussianKernel(curRadius);
    }

    if (resolvedQuality === "low") return sourceTexture;

    // ──── Pass 1: Vertical blur ────
    const vBlur = renderer.getPass("vBlur");
    gl.useProgram(vBlur.program);
    vBlur.setUniform("u_source", sourceTexture, 0);
    vBlur.setUniform("u_resolution", resolution);
    vBlur.setUniformInt("u_blurRadius", curRadius);
    gl.uniform1fv(vBlur.uniforms["u_blurWeights"], state.weights);
    vBlur.render();

    // ──── Pass 2: Horizontal blur ────
    const hBlur = renderer.getPass("hBlur");
    gl.useProgram(hBlur.program);
    hBlur.setUniform("u_source", vBlur.getOutputTexture(), 0);
    hBlur.setUniform("u_resolution", resolution);
    hBlur.setUniformInt("u_blurRadius", curRadius);
    gl.uniform1fv(hBlur.uniforms["u_blurWeights"], state.weights);
    hBlur.render();

    return hBlur.getOutputTexture();
}

/** True once the animated radius has converged on the target. */
export function isBlurSettled(state, targetRadius) {
    return Math.abs(state.display - clampTarget(targetRadius)) < BLUR_SNAP_EPSILON;
}

/** Snap the animated radius exactly onto the target (on ticker sleep). */
export function snapBlur(state, targetRadius) {
    state.display = clampTarget(targetRadius);
}
