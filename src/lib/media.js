export const mirroredMediaPaths = new Set([
    '/images/projects/projects/noid/hero.webp',
    '/videos/0001-0150-trans-opt.webm',
    '/videos/0001-0150-r-trans-opt.webm',
    '/videos/cover-lastframe.png',
    '/videos/projects/noid/FinalRender.webm'
]);

export function mediaOrigin(value) {
    try {
        const url = new URL(value);
        if (url.protocol === 'https:' && url.pathname === '/' && !url.search && !url.hash && !url.username && !url.password) {
            return url.origin;
        }
    } catch { /* No external media origin configured. */ }
    return '';
}

export function projectAssetPath(value, origin, allowScratch = false) {
    if (typeof value !== 'string') return '';
    if (origin && value.startsWith(`${origin}/`)) return value;
    if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '';
    if (!allowScratch && (value === '/_scratch' || value.startsWith('/_scratch/'))) return '';
    return value;
}
