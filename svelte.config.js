import adapter from '@sveltejs/adapter-auto';
import { mediaOrigin } from './src/lib/media.js';

const mediaSources = [...new Set([
	mediaOrigin(process.env.PUBLIC_R2_MEDIA_ORIGIN),
	mediaOrigin(process.env.PUBLIC_R2_BASELINE_ORIGIN)
].filter(Boolean))];

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		// Using auto adapter for compatibility across platforms (Vercel, Render, local preview)
		adapter: adapter(),

		// Content Security Policy for enhanced security
		csp: {
			directives: {
				'default-src': ['self'],
				'script-src': ['self'],
				// Svelte's SSR event replay uses tiny inline event attributes such
				// as `onload="this.__e=event"` until hydration attaches listeners.
				'script-src-attr': ['unsafe-inline'],
				'style-src': ['self', 'unsafe-inline', 'https://fonts.googleapis.com'],
				'font-src': ['self', 'https://fonts.gstatic.com'],
				'img-src': ['self', 'data:', 'blob:', ...mediaSources],
				'media-src': ['self', ...mediaSources],
				'connect-src': ['self'],
				'object-src': ['none'],
				'base-uri': ['self'],
				'form-action': ['self'],
				'frame-ancestors': ['none'],
			},
			mode: 'hash'
		}
	}
};

export default config;
