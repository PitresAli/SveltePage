export function GET() {
    // Prompt under /admin/ so browsers scope cached Basic credentials there.
    return new Response(null, {
        status: 307,
        headers: {
            Location: '/admin/index.html',
            'Cache-Control': 'private, no-store'
        }
    });
}
