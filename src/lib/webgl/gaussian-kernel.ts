/**
 * A 1D Gaussian kernel of the given radius: `radius + 1` weights where index 0
 * is the centre. Weights are normalised so they sum to 1 counting each side
 * twice. Sigma defaults to radius / 2.5.
 */
export function computeGaussianKernel(radius: number, sigma?: number) {
  const size = Math.max(1, Math.min(200, Math.round(radius)));
  const spread = sigma || size / 2.5;

  const weights = new Float32Array(size + 1);
  let sum = 0;
  for (let i = 0; i <= size; i++) {
    const w = Math.exp(-(i * i) / (2 * spread * spread));
    weights[i] = w;
    sum += i === 0 ? w : 2 * w;
  }
  for (let i = 0; i <= size; i++) weights[i] /= sum;
  return weights;
}
