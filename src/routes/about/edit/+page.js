import { dev } from '$app/environment';
import { error } from '@sveltejs/kit';

// The editor only ever functions against a local dev server — its write
// endpoints are dev-gated and Vercel's filesystem is read-only. Hide the route
// entirely in production rather than shipping a dead control surface.
export const prerender = false;

export function load() {
	if (!dev) error(404, 'Not found');
	return {};
}
