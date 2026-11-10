/**
 * ARGO Challenges Custom Precalculated Layout Engine
 *
 * Uses custom layouts for 6 to 8 loose organic cells and a balanced grid up to 16.
 * Instantaneous evaluation with zero runtime Delaunay/Lloyd overhead,
 * preventing any browser freezes or context loss.
 */

const PRECALCULATED_LAYOUTS = {
    landscape: {
        6: [
            // Row 1 (y = 0.28) - 3 cells
            [0.22, 0.28],
            [0.50, 0.28],
            [0.78, 0.28],
            // Row 2 (y = 0.72) - 3 cells
            [0.22, 0.72],
            [0.50, 0.72],
            [0.78, 0.72],
        ],
        7: [
            // Row 1 (y = 0.26) - 2 cells
            [0.35, 0.26],
            [0.65, 0.26],
            // Row 2 (y = 0.50) - 3 cells
            [0.20, 0.50],
            [0.50, 0.50],
            [0.80, 0.50],
            // Row 3 (y = 0.74) - 2 cells
            [0.35, 0.74],
            [0.65, 0.74],
        ],
        8: [
            // Row 1 (y = 0.28) - 4 cells
            [0.14, 0.28],
            [0.38, 0.28],
            [0.62, 0.28],
            [0.86, 0.28],
            // Row 2 (y = 0.72) - 4 cells
            [0.14, 0.72],
            [0.38, 0.72],
            [0.62, 0.72],
            [0.86, 0.72],
        ],
    },
    portrait: {
        6: [
            [0.28, 0.22], [0.72, 0.22],
            [0.28, 0.50], [0.72, 0.50],
            [0.28, 0.78], [0.72, 0.78],
        ],
        7: [
            [0.32, 0.24], [0.68, 0.24],
            [0.18, 0.50], [0.50, 0.50], [0.82, 0.50],
            [0.32, 0.76], [0.68, 0.76],
        ],
        8: [
            [0.28, 0.17], [0.72, 0.17],
            [0.28, 0.39], [0.72, 0.39],
            [0.28, 0.61], [0.72, 0.61],
            [0.28, 0.83], [0.72, 0.83],
        ],
    },
};

/**
 * Main Voronoi Layout computation for ARGO Challenges.
 *
 * @param {number} width - Stage container width in px
 * @param {number} height - Stage container height in px
 * @param {number} requestedCount - Number of challenges (6 to 16)
 * @param {object} [overrides] - Custom tuning parameters
 */
export function computeArgoVoronoiLayout(width, height, requestedCount = 6, overrides = {}) {
    if (width < 20 || height < 20) {
        return { cells: [], allCenters: [], count: 6, gap: 18, smoothness: 50, maxRadius: 175 };
    }

    const count = Math.min(16, Math.max(6, Math.round(requestedCount || 6)));
    const isPortrait = width < 680 && height > width * 0.9;
    const mode = isPortrait ? "portrait" : "landscape";
    let coords = PRECALCULATED_LAYOUTS[mode][count];
    if (!coords) {
        const columns = Math.ceil(Math.sqrt(count * width / height));
        const rows = Math.ceil(count / columns);
        coords = Array.from({ length: count }, (_, i) => {
            const row = Math.floor(i / columns);
            const column = i % columns;
            return [
                0.5 + (column - (columns - 1) / 2) * 0.72 / Math.max(1, columns - 1),
                0.5 + ((rows - 1) / 2 - row) * 0.72 / Math.max(1, rows - 1),
            ];
        });
    }

    // Compute automatic balanced radius based on container dimensions
    const baseDim = isPortrait ? width : Math.min(width, height);
    const autoRadius = count > 8
        ? Math.round(baseDim * (isPortrait ? 0.14 : 0.12))
        : isPortrait
        ? Math.round(baseDim * (count >= 8 ? 0.20 : count === 7 ? 0.22 : 0.24))
        : Math.round(baseDim * (count >= 8 ? 0.23 : count === 7 ? 0.24 : 0.28));

    const maxRadius = Math.max(50, overrides.maxRadius ?? autoRadius);
    const gap = overrides.gap ?? (isPortrait ? 12 : 18);
    const smoothness = overrides.cornerRadius ?? (isPortrait ? 36 : 50);

    const margin = 36;
    const span = Math.round((maxRadius + margin) * 2);

    const allCenters = [];
    const cells = [];

    for (let i = 0; i < count; i++) {
        const [u, v] = coords[i];
        const cx = Math.round(u * width);
        const cy = Math.round(v * height);
        allCenters.push(cx, cy);

        const x = cx - (maxRadius + margin);
        const y = cy - (maxRadius + margin);

        cells.push({
            x,
            y,
            boundsOffset: [x, y],
            width: span,
            height: span,
            centroidGlobal: [cx, cy],
            centroidLocal: [maxRadius + margin, maxRadius + margin],
            challengeIndex: i,
        });
    }

    return {
        cells,
        allCenters,
        count,
        gap,
        smoothness,
        maxRadius,
    };
}
