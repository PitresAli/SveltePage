type LensField = {
  centers: readonly number[];
  smoothness: number;
  gap: number;
};

/** Radius of the circle the shader draws when there is only one lens. */
export const loneRadius = (layout: LensField) => layout.smoothness * 4 - layout.gap * 0.5;

/** Polynomial smooth minimum. Must match the shader's. */
function smin(a: number, b: number, k: number) {
  if (k < 0.001) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Signed distance from (x, y) to lens `index`: negative inside. Mirrors `sdOrganicVoronoi` in the shader. */
export function lensDistance(layout: LensField, index: number, x: number, y: number) {
  const { centers } = layout;
  const count = centers.length / 2;
  const distToThis = Math.hypot(x - centers[index * 2], y - centers[index * 2 + 1]);
  if (count === 1) return distToThis - loneRadius(layout);

  let distToOthers = Infinity;
  let found = false;
  for (let j = 0; j < count; j++) {
    if (j === index) continue;
    const dist = Math.hypot(x - centers[j * 2], y - centers[j * 2 + 1]);
    distToOthers = found ? smin(distToOthers, dist, layout.smoothness) : dist;
    found = true;
  }
  return (distToThis - distToOthers) * 0.5 + layout.gap * 0.5;
}
