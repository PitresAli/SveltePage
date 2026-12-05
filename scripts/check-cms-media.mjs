import { readFile, readdir, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
// Shares the site's own rules for what a media path may be. Importing the TypeScript module
// directly relies on Node's built-in type stripping (Node 22.18 or newer).
import { mediaOrigin, mirroredMediaPaths, projectAssetPath } from '../src/lib/media.ts';

/**
 * Build gate: every image and video the content JSON (src/lib/content/*.json) points at must exist
 * under public/ or on a media origin configured for this deployment. Runs before `next build`, so a
 * CMS draft with a missing file fails its build and the previous deployment stays live.
 */
const mediaFields = new Set(['src', 'fullSrc', 'image', 'images', 'videoSrc', 'videoReverseSrc', 'lastFrameImage']);

function* collectMedia(node, field = '', path = '') {
    if (typeof node === 'string') {
        if (mediaFields.has(field) && node.trim()) yield [path, node];
    } else if (Array.isArray(node)) {
        for (const [index, value] of node.entries()) yield* collectMedia(value, field, `${path}[${index}]`);
    } else if (node && typeof node === 'object') {
        for (const [key, value] of Object.entries(node)) yield* collectMedia(value, key, path ? `${path}.${key}` : key);
    }
}

export async function validateMedia(source, content, assetRoot, origins = [], verifyRemote = false) {
    const problems = [];
    for (const [field, value] of collectMedia(content)) {
        const label = `${source} ${field}: ${value}`;
        if (projectAssetPath(value, '')) {
            try {
                const url = new URL(value, 'https://local.invalid');
                const pathname = decodeURIComponent(url.pathname);
                const parts = pathname.split('/');
                const target = resolve(assetRoot, '.' + pathname);
                const withinRoot = relative(assetRoot, target);
                if (url.origin !== 'https://local.invalid' || parts[1] === '_scratch' ||
                    !withinRoot || withinRoot === '..' || withinRoot.startsWith('..' + sep) ||
                    isAbsolute(withinRoot) || !(await stat(target)).isFile()) {
                    throw new Error('Invalid asset path');
                }
            } catch {
                problems.push(`${label} is missing from public/.`);
            }
        } else if (!origins.some(origin => projectAssetPath(value, origin))) {
            problems.push(`${label} uses local scratch space or an origin unavailable in this deployment.`);
        } else if (verifyRemote) {
            try {
                const response = await fetch(value, { method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(6000) });
                if (!response.ok) problems.push(`${label} returned HTTP ${response.status}.`);
            } catch {
                problems.push(`${label} could not be reached.`);
            }
        }
    }
    return problems;
}

async function main() {
    const repo = fileURLToPath(new URL('../', import.meta.url));
    const contentRoot = resolve(repo, 'src/lib/content');
    const assetRoot = resolve(repo, 'public');
    const baseline = mediaOrigin(process.env.NEXT_PUBLIC_R2_BASELINE_ORIGIN);
    const origins = [mediaOrigin(process.env.NEXT_PUBLIC_R2_MEDIA_ORIGIN), baseline].filter(Boolean);
    const verifyRemote = process.env.VERCEL === '1';
    const files = (await readdir(contentRoot)).filter(file => file.endsWith('.json') && file !== 'project-template.json');
    const failures = (await Promise.all(files.map(async file => {
        const content = JSON.parse(await readFile(resolve(contentRoot, file), 'utf8'));
        return validateMedia(file, content, assetRoot, origins, verifyRemote);
    }))).flat();
    if (baseline && verifyRemote) {
        const images = Array.from(mirroredMediaPaths, path => baseline + path);
        failures.push(...await validateMedia('Published R2 mirrors', { images }, assetRoot, origins, true));
    }
    if (failures.length) {
        console.error('CMS media references must be fixed before deploying:\n' + failures.join('\n'));
        process.exitCode = 1;
    } else {
        console.log('CMS media references verified.');
    }
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) await main();
