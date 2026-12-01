import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import config from '$lib/server/cms/config.yml?raw';
import index from '$lib/server/cms/index.html?raw';
import { mediaOrigin } from '$lib/media.js';

const headers = {
    'Cache-Control': 'private, no-store',
    Vary: 'Authorization',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "frame-ancestors 'none'; base-uri 'none'"
};

const digest = value => createHash('sha256').update(value).digest();

function cmsConfig(branch) {
    const yaml = config.replace(/^  branch: main$/m, () => `  branch: ${JSON.stringify(branch)}`);
    const { CMS_R2_ACCOUNT_ID, CMS_R2_BUCKET, CMS_R2_ACCESS_KEY_ID } = env;
    const publicUrl = mediaOrigin(publicEnv.PUBLIC_R2_MEDIA_ORIGIN);
    if (!CMS_R2_ACCOUNT_ID || !CMS_R2_BUCKET || !CMS_R2_ACCESS_KEY_ID || !publicUrl) return yaml;

    return yaml + '\nmedia_libraries:\n  cloudflare_r2:\n' + Object.entries({
        account_id: CMS_R2_ACCOUNT_ID,
        bucket: CMS_R2_BUCKET,
        access_key_id: CMS_R2_ACCESS_KEY_ID,
        public_url: publicUrl,
        label: 'Cloudflare R2'
    }).map(([key, value]) => `    ${key}: ${JSON.stringify(value)}\n`).join('');
}

export function GET({ request, params }) {
    const file = params.path;
    if (file !== 'index.html' && file !== 'config.yml') {
        return new Response('Not found', { status: 404, headers });
    }

    const password = env.CMS_PASSWORD;
    const preview = env.VERCEL_ENV === 'preview';
    const branch = preview ? env.VERCEL_GIT_COMMIT_REF : 'main';
    if (!password || !branch || (preview && branch === 'main')) {
        return new Response('The content editor is unavailable.', { status: 503, headers });
    }

    const credentials = /^Basic (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
    const expected = Buffer.from(`editor:${password}`, 'utf8').toString('base64');
    if (!timingSafeEqual(digest(credentials), digest(expected))) {
        return new Response('Enter the CMS credentials to continue.', {
            status: 401,
            headers: { ...headers, 'WWW-Authenticate': 'Basic realm="SveltePage CMS", charset="UTF-8"' }
        });
    }

    const isIndex = file === 'index.html';
    return new Response(isIndex ? index : cmsConfig(branch), {
        headers: { ...headers, 'Content-Type': isIndex ? 'text/html; charset=utf-8' : 'application/yaml; charset=utf-8' }
    });
}
