const allowed = 'GET, HEAD, OPTIONS';
const publicHeaders = { 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' };

function byteRange(value, size) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(value);
    if (!match || (!match[1] && !match[2]) || size === 0) return null;
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
    return start <= end && start < size ? { offset: start, length: end - start + 1 } : null;
}

function objectHeaders(object, length = object.size) {
    const headers = new Headers(publicHeaders);
    object.writeHttpMetadata(headers);
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/octet-stream');
    headers.set('Cache-Control', 'public, max-age=300');
    headers.set('Content-Length', String(length));
    headers.set('Accept-Ranges', 'bytes');
    headers.set('ETag', object.httpEtag);
    headers.set('Last-Modified', object.uploaded.toUTCString());
    headers.set('Access-Control-Expose-Headers', 'Accept-Ranges, Content-Range, ETag');
    // User-uploaded media is hosted separately and cannot execute as a page.
    headers.set('Content-Security-Policy', "default-src 'none'; sandbox");
    return headers;
}

export default {
    async fetch(request, env, ctx) {
        const { method, headers } = request;
        if (method === 'OPTIONS') {
            return new Response(null, { status: 204, headers: {
                ...publicHeaders, 'Access-Control-Allow-Methods': allowed,
                'Access-Control-Allow-Headers': 'Range, If-None-Match, If-Range'
            } });
        }
        if (method !== 'GET' && method !== 'HEAD') {
            return new Response(null, { status: 405, headers: { ...publicHeaders, Allow: allowed } });
        }

        const url = new URL(request.url);
        let key;
        try { key = decodeURIComponent(url.pathname.slice(1)); }
        catch { return new Response(null, { status: 400, headers: publicHeaders }); }
        if (!key || key.endsWith('/')) return new Response(null, { status: 404, headers: publicHeaders });

        const rangeHeader = method === 'GET' ? headers.get('Range') : null;
        const ifNoneMatch = headers.get('If-None-Match');
        let range, object;
        if (method === 'HEAD' || rangeHeader || ifNoneMatch) {
            object = await env.MEDIA.head(key);
            if (!object) return new Response(null, { status: 404, headers: publicHeaders });
            if (ifNoneMatch && ifNoneMatch.split(',').some(value => {
                const tag = value.trim().replace(/^W\//, '');
                return tag === '*' || tag === object.httpEtag;
            })) {
                const responseHeaders = objectHeaders(object);
                responseHeaders.delete('Content-Length');
                return new Response(null, { status: 304, headers: responseHeaders });
            }
            if (method === 'HEAD') return new Response(null, { headers: objectHeaders(object) });
            const ifRange = headers.get('If-Range');
            if (rangeHeader && (!ifRange || ifRange === object.httpEtag || ifRange === object.uploaded.toUTCString())) {
                range = byteRange(rangeHeader, object.size);
                if (!range) return new Response(null, { status: 416, headers: {
                    ...publicHeaders, 'Content-Range': `bytes */${object.size}`
                } });
            }
        }

        url.search = '';
        const cacheKey = new Request(url);
        if (!range) {
            const cached = await caches.default.match(cacheKey);
            if (cached) return cached;
        }
        object = await env.MEDIA.get(key, range ? { range } : undefined);
        if (!object) return new Response(null, { status: 404, headers: publicHeaders });
        const responseHeaders = objectHeaders(object, range?.length);
        if (range) responseHeaders.set('Content-Range', `bytes ${range.offset}-${range.offset + range.length - 1}/${object.size}`);
        const response = new Response(object.body, { status: range ? 206 : 200, headers: responseHeaders });
        if (!range) ctx.waitUntil(caches.default.put(cacheKey, response.clone()).catch(() => {}));
        return response;
    }
};
