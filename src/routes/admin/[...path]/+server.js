import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from '$env/dynamic/private';
import config from '$lib/server/cms/config.yml?raw';
import index from '$lib/server/cms/index.html?raw';

const headers = {
    'Cache-Control': 'private, no-store',
    Vary: 'Authorization',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "frame-ancestors 'none'; base-uri 'none'"
};

const digest = value => createHash('sha256').update(value).digest();

export function GET({ request, params }) {
    const file = params.path;
    if (file !== 'index.html' && file !== 'config.yml') {
        return new Response('Not found', { status: 404, headers });
    }

    const password = env.CMS_PASSWORD;
    if (!password) {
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
    return new Response(isIndex ? index : config, {
        headers: { ...headers, 'Content-Type': isIndex ? 'text/html; charset=utf-8' : 'application/yaml; charset=utf-8' }
    });
}
