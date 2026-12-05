/**
 * Voronoi balloon layout.
 *
 * d3-delaunay tessellates the gallery with Lloyd's relaxation, which gives
 * evenly spread "inflated balloon" cells that fill it. Each cell's centre goes
 * to the lens shader, which draws the organic shape itself; this module works
 * out the centres and the box each lens is drawn (and its photo mapped) in.
 */
import { Delaunay } from "d3-delaunay";
import type { Breakpoint } from "./settings";

type Point = [number, number];

export type LayoutConfig = {
  seed: number;
  relaxation: number;
  gap: number;
  radius: number;
  clearX: number;
  clearY: number;
  clearRadius: number;
  spread: number;
};

export type Cell = {
  /** The box the lens is drawn in, in gallery pixels. The photo covers this box. */
  x: number;
  y: number;
  width: number;
  height: number;
  photoIndex: number;
};

export type Layout = {
  cells: Cell[];
  /** Every cell centre as a flat [x1, y1, x2, y2, …] list, in gallery pixels. */
  centers: number[];
  gap: number;
  /** Smooth-min blending between neighbours. A lone lens is a circle of four times this radius. */
  smoothness: number;
};

export const EMPTY_LAYOUT: Layout = { cells: [], centers: [], gap: 0, smoothness: 0 };

/** The shader's centre array holds this many. */
export const MAX_CELLS = 100;

export const breakpointFor = (width: number): Breakpoint =>
  width < 768 ? "phone" : width < 1024 ? "tablet" : "desktop";

/** Seeded PRNG (Mulberry32), so an arrangement is the same on every visit. */
export function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Initial points on a jittered grid, which starts the relaxation off evenly. */
function generateSeedPoints(count: number, width: number, height: number, rng: () => number, spread: number) {
  const points: Point[] = [];

  // Grid dimensions that best fit the aspect ratio.
  const aspect = width / height;
  let cols = Math.max(1, Math.round(Math.sqrt(count * aspect)));
  let rows = Math.max(1, Math.round(count / cols));
  while (cols * rows < count) {
    if (cols / rows < aspect) cols++;
    else rows++;
  }

  const cellW = width / cols;
  const cellH = height / rows;
  const marginX = (1 - spread) * width * 0.5;
  const marginY = (1 - spread) * height * 0.5;

  let idx = 0;
  for (let row = 0; row < rows && idx < count; row++) {
    for (let col = 0; col < cols && idx < count; col++) {
      const jitterX = (rng() - 0.5) * cellW * 0.6;
      const jitterY = (rng() - 0.5) * cellH * 0.6;
      const x = marginX + (col + 0.5) * ((width - 2 * marginX) / cols) + jitterX;
      const y = marginY + (row + 0.5) * ((height - 2 * marginY) / rows) + jitterY;
      points.push([Math.max(5, Math.min(width - 5, x)), Math.max(5, Math.min(height - 5, y))]);
      idx++;
    }
  }
  return points;
}

/** Lloyd's relaxation: move each point toward its cell's centroid, nudging it away from the title. */
function lloydRelax(
  points: Point[],
  width: number,
  height: number,
  steps: number,
  header: { x: number; y: number; radius: number },
) {
  for (let step = 0; step < steps; step++) {
    const voronoi = Delaunay.from(points).voronoi([0, 0, width, height]);

    for (let i = 0; i < points.length; i++) {
      const cell = voronoi.cellPolygon(i);
      if (!cell) continue;

      let cx = 0;
      let cy = 0;
      let area = 0;
      for (let j = 0; j < cell.length - 1; j++) {
        const [x0, y0] = cell[j];
        const [x1, y1] = cell[j + 1];
        const cross = x0 * y1 - x1 * y0;
        area += cross;
        cx += (x0 + x1) * cross;
        cy += (y0 + y1) * cross;
      }
      area *= 0.5;
      if (Math.abs(area) < 1e-10) continue;
      cx /= 6 * area;
      cy /= 6 * area;

      const dx = cx - header.x;
      const dy = cy - header.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < header.radius && dist > 0) {
        const push = (header.radius - dist) / header.radius;
        // Stronger push near the centre of the zone.
        const strength = push * push * 0.4;
        cx += (dx / dist) * header.radius * strength;
        cy += (dy / dist) * header.radius * strength;
      }

      cx = Math.max(1, Math.min(width - 1, cx));
      cy = Math.max(1, Math.min(height - 1, cy));

      // Blend toward the centroid rather than jumping: more stable.
      const blend = 0.7;
      points[i][0] = points[i][0] * (1 - blend) + cx * blend;
      points[i][1] = points[i][1] * (1 - blend) + cy * blend;
    }
  }
  return points;
}

type Edge = { px: number; py: number; dx: number; dy: number };

function lineLineIntersect(a: Edge, b: Edge): Point | null {
  const cross = a.dx * b.dy - a.dy * b.dx;
  if (Math.abs(cross) < 1e-10) return null;
  const t = ((b.px - a.px) * b.dy - (b.py - a.py) * b.dx) / cross;
  return [a.px + a.dx * t, a.py + a.dy * t];
}

/** Inset a convex polygon by `amount` along each edge normal, or null if it collapses. */
function insetConvexPolygon(vertices: Point[], amount: number): Point[] | null {
  if (amount <= 0) return vertices.slice();
  const n = vertices.length;
  if (n < 3) return null;

  const edges: Edge[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const dx = vertices[j][0] - vertices[i][0];
    const dy = vertices[j][1] - vertices[i][1];
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1e-10) continue;
    // d3-delaunay cells wind so that (-dy, dx) points inward.
    edges.push({
      px: vertices[i][0] + (-dy / len) * amount,
      py: vertices[i][1] + (dx / len) * amount,
      dx: dx / len,
      dy: dy / len,
    });
  }
  if (edges.length < 3) return null;

  const result: Point[] = [];
  for (let i = 0; i < edges.length; i++) {
    const point = lineLineIntersect(edges[i], edges[(i + 1) % edges.length]);
    if (!point) return null;
    result.push(point);
  }

  let area = 0;
  for (let i = 0; i < result.length; i++) {
    const j = (i + 1) % result.length;
    area += (result[j][0] - result[i][0]) * (result[j][1] + result[i][1]);
  }
  return Math.abs(area) < 1 ? null : result;
}

function polygonCentroid(vertices: Point[]): Point {
  let cx = 0;
  let cy = 0;
  for (const [x, y] of vertices) {
    cx += x;
    cy += y;
  }
  return [cx / vertices.length, cy / vertices.length];
}

/** Distance from `centroid` to the polygon's nearest edge line. */
function maxInscribedDepth(vertices: Point[], centroid: Point) {
  let minDist = Infinity;
  const n = vertices.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ex = vertices[j][0] - vertices[i][0];
    const ey = vertices[j][1] - vertices[i][1];
    const len = Math.sqrt(ex * ex + ey * ey);
    if (len < 1e-10) continue;
    const dist = Math.abs((centroid[0] - vertices[i][0]) * (ey / len) + (centroid[1] - vertices[i][1]) * (-ex / len));
    if (dist < minDist) minDist = dist;
  }
  return minDist;
}

/** Lay `count` lenses out in a `width` × `height` gallery. */
export function computeVoronoiLayout(width: number, height: number, count: number, cfg: LayoutConfig): Layout {
  if (width < 10 || height < 10 || count < 1) return EMPTY_LAYOUT;

  const rng = mulberry32(cfg.seed);
  const minDim = Math.min(width, height);
  const points = lloydRelax(
    generateSeedPoints(count, width, height, rng, cfg.spread),
    width,
    height,
    cfg.relaxation,
    { x: width * cfg.clearX, y: height * cfg.clearY, radius: minDim * cfg.clearRadius },
  );

  const voronoi = Delaunay.from(points).voronoi([0, 0, width, height]);
  const gapInset = cfg.gap / 2;
  const cells: Cell[] = [];
  const centers: number[] = [];

  for (let i = 0; i < count; i++) {
    const closed = voronoi.cellPolygon(i);
    if (!closed) continue;
    // d3 repeats the first vertex at the end.
    const polygon: Point[] = closed.slice(0, -1);

    // Shrink the corner radius until gap + radius fits inside the cell (2 px to spare).
    const maxDepthBase = maxInscribedDepth(polygon, polygonCentroid(polygon));
    const effectiveRadius = Math.min(cfg.radius, Math.max(0, maxDepthBase - gapInset - 2));

    let finalRadius = effectiveRadius;
    let insetPoly = insetConvexPolygon(polygon, gapInset + effectiveRadius);
    if (!insetPoly || insetPoly.length < 3) {
      finalRadius = 0;
      insetPoly = insetConvexPolygon(polygon, gapInset);
      if (!insetPoly || insetPoly.length < 3) insetPoly = polygon;
    }

    // The shape swells back out by the radius, and the smooth blend needs room beyond that.
    const padding = finalRadius + 40;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [x, y] of insetPoly) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

    const [cx, cy] = polygonCentroid(insetPoly);
    centers.push(cx, cy);
    cells.push({
      x: minX - padding,
      y: minY - padding,
      width: maxX - minX + padding * 2,
      height: maxY - minY + padding * 2,
      photoIndex: i,
    });
  }

  return { cells, centers, gap: cfg.gap, smoothness: cfg.radius };
}

/**
 * A lone lens is a circle in the middle of the gallery, which on a short
 * screen (a phone on its side) runs under the title. Shrink it and move it
 * down just enough to clear `top`. Where it already fits, nothing changes.
 */
export function fitLoneLens(layout: Layout, top: number, height: number, margin = 16): Layout {
  const [cell] = layout.cells;
  if (layout.cells.length !== 1 || !cell) return layout;
  const radius = loneRadius(layout);
  const centre = layout.centers[1];
  const ceiling = top + margin;
  if (centre - radius >= ceiling) return layout;

  const fitted = Math.max(24, Math.min(radius, (height - margin - ceiling) / 2));
  const shift = Math.max(centre, ceiling + fitted) - centre;
  return {
    ...layout,
    // The photo's box moves with the lens, so it still shows the middle of the photo.
    cells: [{ ...cell, y: cell.y + shift }],
    centers: [layout.centers[0], centre + shift],
    smoothness: (fitted + layout.gap / 2) / 4,
  };
}

/** Radius of the circle the shader draws when there is only one lens. */
const loneRadius = (layout: Layout) => layout.smoothness * 4 - layout.gap * 0.5;

/** Polynomial smooth minimum. Must match the shader's. */
function smin(a: number, b: number, k: number) {
  if (k < 0.001) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Signed distance from (x, y) to lens `index`: negative inside. Mirrors `sdOrganicVoronoi` in the shader. */
export function lensDistance(layout: Layout, index: number, x: number, y: number) {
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

/** The lens under a point, or -1. Only the lens with the nearest centre can contain it. */
export function lensAt(layout: Layout, x: number, y: number) {
  const { centers } = layout;
  let nearest = -1;
  let best = Infinity;
  for (let i = 0; i < centers.length / 2; i++) {
    const dist = Math.hypot(x - centers[i * 2], y - centers[i * 2 + 1]);
    if (dist < best) {
      best = dist;
      nearest = i;
    }
  }
  return nearest >= 0 && lensDistance(layout, nearest, x, y) < 0 ? nearest : -1;
}

export type Disc = { x: number; y: number; radius: number };

/**
 * The largest circle around each lens's centre that stays inside the lens and
 * the gallery: where the keyboard focus ring goes, and what the plain
 * (no WebGL) version of the lens is clipped to.
 */
export function lensDiscs(layout: Layout, width: number, height: number): Disc[] {
  return layout.cells.map((_, index) => {
    const x = layout.centers[index * 2];
    const y = layout.centers[index * 2 + 1];
    const inside = -lensDistance(layout, index, x, y);
    return { x, y, radius: Math.max(16, Math.min(inside, x, y, width - x, height - y)) };
  });
}
