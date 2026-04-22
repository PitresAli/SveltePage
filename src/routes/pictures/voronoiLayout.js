/**
 * Voronoi Balloon Layout Engine
 * 
 * Uses d3-delaunay to generate a Voronoi tessellation with Lloyd's relaxation,
 * producing equidistant "inflated balloon" cells that fill the viewport.
 * 
 * Each cell is inset by gap/2 and corner-rounded via sdPolygon - cornerRadius
 * in the shader. This module computes the geometry on the CPU.
 */

import { Delaunay } from 'd3-delaunay';

// ─── Seeded PRNG (Mulberry32) ───
function mulberry32(seed) {
    return function () {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// ─── Breakpoint-specific defaults ───
const BREAKPOINTS = {
    desktop: {
        seed: 42,
        relaxationSteps: 14,
        gap: 24,
        cornerRadius: 64,
        headerClearanceX: 0.5, // fraction of width
        headerClearanceY: 0.12, // fraction of height
        headerClearanceRadius: 0.15, // fraction of min dimension
        initialSpread: 0.85, // how wide initial points spread (fraction of dimension)
    },
    tablet: {
        seed: 77,
        relaxationSteps: 12,
        gap: 20,
        cornerRadius: 48,
        headerClearanceX: 0.5,
        headerClearanceY: 0.10,
        headerClearanceRadius: 0.18,
        initialSpread: 0.80,
    },
    mobile: {
        seed: 13,
        relaxationSteps: 10,
        gap: 8,
        cornerRadius: 32,
        headerClearanceX: 0.5,
        headerClearanceY: 0.08,
        headerClearanceRadius: 0.22,
        initialSpread: 0.75,
    },
};

/**
 * Detect breakpoint from width
 */
function getBreakpoint(width) {
    if (width < 768) return 'mobile';
    if (width < 1024) return 'tablet';
    return 'desktop';
}

/**
 * Generate initial seed points distributed across the viewport.
 * Uses a jittered grid approach for more uniform initial placement.
 */
function generateSeedPoints(count, width, height, rng, spread) {
    const points = [];

    // Compute grid dimensions that best fit the aspect ratio
    const aspect = width / height;
    let cols = Math.round(Math.sqrt(count * aspect));
    let rows = Math.round(count / cols);

    // Ensure we have enough slots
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
            // Center of grid cell + jitter
            const jitterX = (rng() - 0.5) * cellW * 0.6;
            const jitterY = (rng() - 0.5) * cellH * 0.6;

            let x = marginX + (col + 0.5) * ((width - 2 * marginX) / cols) + jitterX;
            let y = marginY + (row + 0.5) * ((height - 2 * marginY) / rows) + jitterY;

            // Clamp inside bounds
            x = Math.max(5, Math.min(width - 5, x));
            y = Math.max(5, Math.min(height - 5, y));

            points.push([x, y]);
            idx++;
        }
    }

    return points;
}

/**
 * Lloyd's relaxation: move each point to its cell's centroid.
 * This produces the equidistant, uniform cell distribution.
 */
function lloydRelax(points, width, height, steps, headerCfg) {
    const bounds = [0, 0, width, height];

    for (let step = 0; step < steps; step++) {
        const delaunay = Delaunay.from(points);
        const voronoi = delaunay.voronoi(bounds);

        for (let i = 0; i < points.length; i++) {
            const cell = voronoi.cellPolygon(i);
            if (!cell) continue;

            // Compute centroid of the polygon
            let cx = 0, cy = 0, area = 0;
            for (let j = 0; j < cell.length - 1; j++) {
                const x0 = cell[j][0], y0 = cell[j][1];
                const x1 = cell[j + 1][0], y1 = cell[j + 1][1];
                const cross = x0 * y1 - x1 * y0;
                area += cross;
                cx += (x0 + x1) * cross;
                cy += (y0 + y1) * cross;
            }
            area *= 0.5;
            if (Math.abs(area) < 1e-10) continue;

            cx /= (6 * area);
            cy /= (6 * area);

            // Header avoidance: push centroid away from header zone
            if (headerCfg) {
                const hx = headerCfg.x;
                const hy = headerCfg.y;
                const hr = headerCfg.radius;
                const dx = cx - hx;
                const dy = cy - hy;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < hr && dist > 0) {
                    const push = (hr - dist) / hr;
                    // Stronger push near center
                    const strength = push * push * 0.4;
                    cx += (dx / dist) * hr * strength;
                    cy += (dy / dist) * hr * strength;
                }
            }

            // Clamp inside bounds
            cx = Math.max(1, Math.min(width - 1, cx));
            cy = Math.max(1, Math.min(height - 1, cy));

            // Blend toward centroid (not full jump — more stable)
            const blend = 0.7;
            points[i][0] = points[i][0] * (1 - blend) + cx * blend;
            points[i][1] = points[i][1] * (1 - blend) + cy * blend;
        }
    }

    return points;
}

/**
 * Inset a convex polygon by `amount` pixels along each edge normal.
 * Returns the inset polygon vertices, or null if the polygon collapses.
 */
function insetConvexPolygon(vertices, amount) {
    if (amount <= 0) return vertices.slice();

    const n = vertices.length;
    if (n < 3) return null;

    // Compute inward-offset edges
    const edges = [];
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const dx = vertices[j][0] - vertices[i][0];
        const dy = vertices[j][1] - vertices[i][1];
        const len = Math.sqrt(dx * dx + dy * dy);
        if (len < 1e-10) continue;

        // Inward normal (for CCW winding, inward = left-hand normal)
        // Voronoi cells from d3-delaunay are typically CCW.
        // Left-hand normal of (dx, dy) is (-dy, dx).
        const nx = -dy / len;
        const ny = dx / len;

        edges.push({
            // Offset origin point along normal
            px: vertices[i][0] + nx * amount,
            py: vertices[i][1] + ny * amount,
            // Direction
            dx: dx / len,
            dy: dy / len,
        });
    }

    if (edges.length < 3) return null;

    // Intersect consecutive offset edges
    const result = [];
    for (let i = 0; i < edges.length; i++) {
        const j = (i + 1) % edges.length;
        const pt = lineLineIntersect(edges[i], edges[j]);
        if (!pt) return null; // Lines parallel — polygon collapsed
        result.push(pt);
    }

    // Verify the polygon didn't collapse (area should be positive)
    let area = 0;
    for (let i = 0; i < result.length; i++) {
        const j = (i + 1) % result.length;
        area += (result[j][0] - result[i][0]) * (result[j][1] + result[i][1]);
    }
    if (Math.abs(area) < 1) return null;

    return result;
}

/**
 * Line-line intersection between two lines defined by point + direction.
 */
function lineLineIntersect(a, b) {
    const cross = a.dx * b.dy - a.dy * b.dx;
    if (Math.abs(cross) < 1e-10) return null;

    const dx = b.px - a.px;
    const dy = b.py - a.py;
    const t = (dx * b.dy - dy * b.dx) / cross;

    return [a.px + a.dx * t, a.py + a.dy * t];
}

/**
 * Compute bounding box of a polygon (with optional padding).
 */
function polygonBounds(vertices, padding = 0) {
    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;

    for (const [x, y] of vertices) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
    }

    return {
        x: minX - padding,
        y: minY - padding,
        width: maxX - minX + padding * 2,
        height: maxY - minY + padding * 2,
    };
}

/**
 * Compute polygon centroid.
 */
function polygonCentroid(vertices) {
    let cx = 0, cy = 0;
    for (const [x, y] of vertices) {
        cx += x;
        cy += y;
    }
    return [cx / vertices.length, cy / vertices.length];
}

/**
 * Maximum inscribed distance (approximate) — distance from centroid to nearest edge.
 */
function maxInscribedDepth(vertices, centroid) {
    let minDist = Infinity;
    const n = vertices.length;

    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const ex = vertices[j][0] - vertices[i][0];
        const ey = vertices[j][1] - vertices[i][1];
        const len = Math.sqrt(ex * ex + ey * ey);
        if (len < 1e-10) continue;

        // Normal of edge (pointing inward for CW polygon)
        const nx = ey / len;
        const ny = -ex / len;

        // Distance from centroid to this edge line
        const dx = centroid[0] - vertices[i][0];
        const dy = centroid[1] - vertices[i][1];
        const dist = Math.abs(dx * nx + dy * ny);

        if (dist < minDist) minDist = dist;
    }

    return minDist;
}


/**
 * Main layout computation.
 * 
 * @param {number} width - Container width in px
 * @param {number} height - Container height in px
 * @param {number} count - Number of images/cells
 * @param {object} [overrides] - Optional parameter overrides
 * @returns {{ cells: Array<{ x, y, width, height, vertices, verticesLocal, centroidLocal, maxDepth, photoIndex }> }}
 */
export function computeVoronoiLayout(width, height, count, overrides = {}) {
    if (width < 10 || height < 10 || count < 1) {
        return { cells: [] };
    }

    const bp = getBreakpoint(width);
    const cfg = { ...BREAKPOINTS[bp], ...overrides };

    const rng = mulberry32(cfg.seed);

    // Generate initial seed points (jittered grid)
    let points = generateSeedPoints(count, width, height, rng, cfg.initialSpread);

    // Header avoidance config
    const minDim = Math.min(width, height);
    const headerCfg = {
        x: width * cfg.headerClearanceX,
        y: height * cfg.headerClearanceY,
        radius: minDim * cfg.headerClearanceRadius,
    };

    // Lloyd's relaxation for equidistant cells
    points = lloydRelax(points, width, height, cfg.relaxationSteps, headerCfg);

    // Compute final Voronoi
    const delaunay = Delaunay.from(points);
    const voronoi = delaunay.voronoi([0, 0, width, height]);

    const cells = [];
    const gapInset = cfg.gap / 2;

    const allCenters = [];
    for (let i = 0; i < count; i++) {
        let polygon = voronoi.cellPolygon(i);
        if (!polygon) continue;

        // Remove closing vertex (d3 repeats first vertex at end)
        polygon = polygon.slice(0, -1);

        // Calculate geometry of the base polygon to determine limits
        const centroidBase = polygonCentroid(polygon);
        const maxDepthBase = maxInscribedDepth(polygon, centroidBase);

        // Dynamically adjust corner radius to fit within the cell
        // We need: (gapInset + effectiveRadius) < maxDepthBase
        // So: effectiveRadius < maxDepthBase - gapInset
        // We add a safety margin of 2px
        const maxPossibleRadius = Math.max(0, maxDepthBase - gapInset - 2);
        const effectiveRadius = Math.min(cfg.cornerRadius, maxPossibleRadius);

        // Calculate total inset required
        const totalInset = gapInset + effectiveRadius;

        // Inset polygon
        let insetPoly = insetConvexPolygon(polygon, totalInset);

        // If keeping the radius fails (should rarely happen with our clamp),
        // fallback to just the gap inset (sharp corners)
        let finalRadius = effectiveRadius;
        if (!insetPoly || insetPoly.length < 3) {
            // Fallback: Try sharp corners
            finalRadius = 0;
            insetPoly = insetConvexPolygon(polygon, gapInset);

            if (!insetPoly || insetPoly.length < 3) {
                // If even the gap is too big, use original polygon
                insetPoly = polygon;
            }
        }

        // We add extra padding because the SDF expands the shape by effectiveRadius
        // Also add generous margin for smin blending
        const padding = finalRadius + 40;
        const bounds = polygonBounds(insetPoly, padding);

        // Convert vertices to local coordinates (relative to bounding box)
        const verticesLocal = insetPoly.map(([x, y]) => [
            x - bounds.x,
            y - bounds.y,
        ]);

        // Re-compute centroid in local space (it shifts slightly due to inset if asymmetric,
        // but using the original centroid relative to bounds is safer for visual stability)
        const centroidGlobal = polygonCentroid(insetPoly);
        allCenters.push(centroidGlobal[0], centroidGlobal[1]);
        const centroidLocal = [
            centroidGlobal[0] - bounds.x,
            centroidGlobal[1] - bounds.y,
        ];

        // Re-calculate max depth for the INSET polygon (for shader normalization)
        const maxDepth = maxInscribedDepth(insetPoly, centroidGlobal);

        cells.push({
            // Position and size (for absolute positioning)
            x: bounds.x,
            y: bounds.y,
            // Offset for shader coordinate mapping
            boundsOffset: [bounds.x, bounds.y],
            width: bounds.width,
            height: bounds.height,
            // Polygon vertices in global space (for CSS clip-path fallback)
            vertices: insetPoly,
            // Polygon vertices in local/canvas space (for shader)
            verticesLocal,
            // Centroid in local space (for shader lighting)
            centroidLocal,
            // Maximum inscribed depth (for shader normalization)
            maxDepth,
            // Corner radius
            cornerRadius: finalRadius,
            // Photo index
            photoIndex: i,
        });
    }

    return {
        cells,
        breakpoint: bp,
        allCenters,
        gap: cfg.gap,
        smoothness: cfg.cornerRadius,
    };
}
