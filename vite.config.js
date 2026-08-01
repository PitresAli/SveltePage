import { sveltekit } from '@sveltejs/kit/vite';
import { enhancedImages } from '@sveltejs/enhanced-img';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		enhancedImages(),
		sveltekit()
	],
	server: {
		host: '0.0.0.0',
		allowedHosts: true,
		watch: {
			ignored: ['**/src/lib/contactSettings.json']
		}
	}
});
