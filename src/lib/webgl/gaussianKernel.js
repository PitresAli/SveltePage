/**
 * Compute a 1D Gaussian kernel of the given radius.
 * Returns an array of (radius+1) weights where index 0 is the center weight.
 * Weights are normalized so they sum to 1 (counting symmetric pairs).
 * @param {number} radius - Blur radius in pixels (clamped to 1..200)
 * @param {number} [sigma] - Optional sigma; defaults to radius / 2.5
 * @returns {Float32Array}
 */
export function computeGaussianKernel(radius, sigma) {
    radius = Math.max(1, Math.min(200, Math.round(radius)));
    if (!sigma) sigma = radius / 2.5;

    const weights = new Float32Array(radius + 1);
    let sum = 0;

    for (let i = 0; i <= radius; i++) {
        const w = Math.exp(-(i * i) / (2 * sigma * sigma));
        weights[i] = w;
        sum += i === 0 ? w : 2 * w; // center counted once, sides twice
    }

    // Normalize
    for (let i = 0; i <= radius; i++) {
        weights[i] /= sum;
    }

    return weights;
}
