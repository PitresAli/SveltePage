/**
 * True Voronoi challenge layout.
 *
 * Sites are seeded inside the unit disk, Lloyd-relaxed (against disk-clipped
 * cells so edge cells hug the boundary), then each site's cell polygon is
 * clipped to the unit circle. Each cell's display circle is sized to the
 * maximum inscribed radius (min distance from center to cell edges), so the
 * circles genuinely look like the inscribed circles of a Voronoi diagram —
 * edges included. The page stretches the whole scene once (scaleY) to read
 * as an ellipse; nothing is counter-scaled per bubble.
 */

import { Delaunay } from "d3-delaunay";

function mulberry32(seed) {
    return function () {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function samplePointsInCircle(count, rng, radius) {
    const points = [];
    for (let i = 0; i < count; i++) {
        const angle = rng() * Math.PI * 2;
        const r = Math.sqrt(rng()) * radius;
        points.push([Math.cos(angle) * r, Math.sin(angle) * r]);
    }
    return points;
}

function circleIntersectT(a, b, cx, cy, R) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const ax = a[0] - cx;
    const ay = a[1] - cy;
    const A = dx * dx + dy * dy;
    if (A < 1e-12) return 0.5;
    const B = 2 * (ax * dx + ay * dy);
    const C = ax * ax + ay * ay - R * R;
    let disc = B * B - 4 * A * C;
    if (disc < 0) disc = 0;
    let t = (-B + Math.sqrt(disc)) / (2 * A);
    if (!(t >= 0 && t <= 1)) t = (-B - Math.sqrt(disc)) / (2 * A);
    return Math.min(1, Math.max(0, t));
}

/** Sutherland–Hodgman clip of an open polygon against a circle. */
export function clipPolygonToCircle(poly, cx, cy, R) {
    const n = poly.length;
    if (n < 3) return [];
    const inside = (p) =>
        (p[0] - cx) * (p[0] - cx) + (p[1] - cy) * (p[1] - cy) <= R * R;
    const out = [];
    for (let i = 0; i < n; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % n];
        const ia = inside(a);
        const ib = inside(b);
        if (ia && ib) {
            out.push([b[0], b[1]]);
        } else if (ia) {
            const t = circleIntersectT(a, b, cx, cy, R);
            out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
        } else if (ib) {
            const t = circleIntersectT(a, b, cx, cy, R);
            out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
            out.push([b[0], b[1]]);
        }
    }
    // Dedupe near-identical consecutive points.
    const clean = [];
    for (const p of out) {
        const last = clean[clean.length - 1];
        if (
            !last ||
            Math.abs(last[0] - p[0]) > 1e-9 ||
            Math.abs(last[1] - p[1]) > 1e-9
        ) {
            clean.push(p);
        }
    }
    return clean;
}

function polygonCentroid(vertices) {
    let sx = 0;
    let sy = 0;
    for (const [x, y] of vertices) {
        sx += x;
        sy += y;
    }
    return [sx / vertices.length, sy / vertices.length];
}

function maxInscribedDepth(vertices, center) {
    let minDist = Infinity;
    const n = vertices.length;
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const ex = vertices[j][0] - vertices[i][0];
        const ey = vertices[j][1] - vertices[i][1];
        const len = Math.hypot(ex, ey);
        if (len < 1e-9) continue;
        const nx = -ey / len;
        const ny = ex / len;
        const dx = center[0] - vertices[i][0];
        const dy = center[1] - vertices[i][1];
        const dist = Math.abs(dx * nx + dy * ny);
        if (dist < minDist) minDist = dist;
    }
    return minDist === Infinity ? 0.01 : minDist;
}

function lloydRelax(sites, steps, rng) {
    const R = 0.98;
    for (let step = 0; step < steps; step++) {
        if (sites.length < 3) break;
        const delaunay = Delaunay.from(sites);
        const voronoi = delaunay.voronoi([-2, -2, 2, 2]);
        let i = 0;
        for (const site of sites) {
            let cell = voronoi.cellPolygon(i);
            if (cell) cell = cell.slice(0, -1);
            if (!cell || cell.length < 3) {
                i++;
                continue;
            }
            const clipped = clipPolygonToCircle(cell, 0, 0, R);
            if (clipped.length < 3) {
                i++;
                continue;
            }
            const [cx, cy] = polygonCentroid(clipped);
            const blend = step < steps - 1 ? 0.8 : 0.5;
            site[0] = site[0] * (1 - blend) + cx * blend;
            site[1] = site[1] * (1 - blend) + cy * blend;
            // jitter slightly to avoid perfect coincidences
            site[0] += (rng() - 0.5) * 0.004;
            site[1] += (rng() - 0.5) * 0.004;
            i++;
        }
    }
}

/**
 * @param {number} count
 * @param {{ seed?: number, steps?: number, gap?: number }} [opts]
 * @returns {{ cells: Array<{ index, site, polygon, center, inRadius }> }}
 */
export function computeChallengeLayout(count, opts = {}) {
    if (count < 1) return { cells: [] };
    const seed = opts.seed ?? 42;
    const steps = opts.steps ?? 8;
    const gap = opts.gap ?? 0.045;
    const rng = mulberry32(seed);
    const R = 0.98;

    if (count === 1) {
        const site = [0, 0];
        const poly = [
            [0, 1],
            [0.95, 0.31],
            [0.59, -0.81],
            [-0.59, -0.81],
            [-0.95, 0.31],
        ];
        const clipped = clipPolygonToCircle(poly, 0, 0, R);
        return {
            cells: [
                {
                    index: 0,
                    site,
                    polygon: clipped,
                    inRadius: Math.max(0.4, maxInscribedDepth(clipped, site) - gap),
                },
            ],
        };
    }

    const sites = samplePointsInCircle(count, rng, 0.78);
    lloydRelax(sites, steps, rng);

    const delaunay = Delaunay.from(sites);
    const voronoi = delaunay.voronoi([-2, -2, 2, 2]);

    const cells = [];
    for (let i = 0; i < sites.length; i++) {
        let polygon = voronoi.cellPolygon(i);
        if (polygon) polygon = polygon.slice(0, -1);
        if (!polygon || polygon.length < 3) continue;

        const clipped = clipPolygonToCircle(polygon, 0, 0, R);
        if (clipped.length < 3) continue;

        const [cx, cy] = polygonCentroid(clipped);
        let inRadius = maxInscribedDepth(clipped, [cx, cy]) - gap;
        inRadius = Math.max(0.03, inRadius);

        cells.push({
            index: i,
            site: [sites[i][0], sites[i][1]],
            polygon: clipped,
            inRadius,
        });
    }

    return { cells };
}