import { json } from '@sveltejs/kit';
import { dev } from '$app/environment';
import fs from 'fs';
import path from 'path';

/**
 * Preset store for the /about skybox.
 *
 * A preset couples one panorama with the full settings snapshot that produced
 * it, so /about can be restored to an exact look without the live raymarcher.
 * Writes land in the repo and are committed — Vercel's filesystem is read-only,
 * so this endpoint only functions during local dev.
 */

const PRESETS_PATH = path.resolve('src/lib/aboutPresets.json');
const STATIC_DIR = path.resolve('static');
const SKY_DIR = path.resolve('static/sky');

function isWithin(parent, candidate) {
	const relative = path.relative(parent, candidate);
	return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

// Two tiers: the 4k is the visual target, the 2k is what weak GPUs get.
// VRAM is driven by dimensions, not file size, so the small tier is the one
// that actually keeps integrated graphics alive (8MB vs 32MB resident).
const TIERS = [
	{ suffix: '2k', width: 2048 },
	{ suffix: '4k', width: 4096 }
];

function readStore() {
	try {
		return JSON.parse(fs.readFileSync(PRESETS_PATH, 'utf8'));
	} catch {
		return { active: null, presets: [] };
	}
}

function writeStore(store) {
	fs.writeFileSync(PRESETS_PATH, JSON.stringify(store, null, 2) + '\n', 'utf8');
}

function slugify(name) {
	return (
		name
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 48) || 'preset'
	);
}

function devOnly() {
	return json(
		{ error: 'Presets are editable in local dev only — commit the result to publish it.' },
		{ status: 403 }
	);
}

/** GET — the full store */
export async function GET() {
	return json(readStore());
}

/**
 * POST — save a preset.
 * Transcodes the source panorama into WebP tiers so /about never ships a 12MB PNG.
 */
export async function POST({ request }) {
	if (!dev) return devOnly();

	try {
		const { name, source, settings } = await request.json();

		if (!name || !source || !settings) {
			return json({ error: 'name, source and settings are required' }, { status: 400 });
		}

		// `source` is a public URL like /renders/foo.png — resolve it under static/
		// and refuse anything that escapes, since it is used as a read path.
		const rel = source.replace(/^\/+/, '');
		const srcPath = path.resolve(STATIC_DIR, rel);
		if (!isWithin(STATIC_DIR, srcPath)) {
			return json({ error: 'Invalid source path' }, { status: 400 });
		}
		if (!fs.existsSync(srcPath)) {
			return json({ error: `Source not found: ${source}` }, { status: 404 });
		}

		fs.mkdirSync(SKY_DIR, { recursive: true });

		// Imported lazily so the production serverless bundle never pulls in
		// sharp's native binaries for a route that refuses to run there anyway.
		const sharp = (await import('sharp')).default;

		const slug = slugify(name);
		const meta = await sharp(srcPath).metadata();
		const images = {};

		for (const tier of TIERS) {
			// Never upscale — a 2k source stays 2k rather than being inflated.
			const width = Math.min(tier.width, meta.width || tier.width);
			const outName = `${slug}-${tier.suffix}.webp`;
			await sharp(srcPath)
				.resize({ width, height: Math.round(width / 2), fit: 'fill' })
				.webp({ quality: 88, effort: 5 })
				.toFile(path.join(SKY_DIR, outName));
			images[tier.suffix] = {
				url: `/sky/${outName}`,
				width,
				height: Math.round(width / 2),
				size: fs.statSync(path.join(SKY_DIR, outName)).size
			};
		}

		const store = readStore();
		const preset = {
			id: slug,
			name,
			source,
			images,
			created: Date.now(),
			settings
		};

		// Re-saving under an existing name replaces it rather than duplicating.
		const idx = store.presets.findIndex((p) => p.id === slug);
		if (idx >= 0) store.presets[idx] = preset;
		else store.presets.push(preset);

		// First preset saved becomes the live one automatically.
		if (!store.active) store.active = slug;

		writeStore(store);
		return json({ success: true, preset, active: store.active });
	} catch (e) {
		return json({ error: e.message }, { status: 500 });
	}
}

/** PATCH — choose which preset /about renders */
export async function PATCH({ request }) {
	if (!dev) return devOnly();

	try {
		const { active } = await request.json();
		const store = readStore();

		if (active !== null && !store.presets.some((p) => p.id === active)) {
			return json({ error: `No preset with id "${active}"` }, { status: 404 });
		}

		store.active = active;
		writeStore(store);
		return json({ success: true, active });
	} catch (e) {
		return json({ error: e.message }, { status: 500 });
	}
}

/** DELETE — drop a preset and its generated images */
export async function DELETE({ request }) {
	if (!dev) return devOnly();

	try {
		const { id } = await request.json();
		const store = readStore();
		const preset = store.presets.find((p) => p.id === id);

		if (!preset) return json({ error: 'Preset not found' }, { status: 404 });

		for (const img of Object.values(preset.images ?? {})) {
			const p = path.resolve('static', img.url.replace(/^\/+/, ''));
			if (isWithin(SKY_DIR, p) && fs.existsSync(p)) fs.unlinkSync(p);
		}

		store.presets = store.presets.filter((p) => p.id !== id);
		if (store.active === id) store.active = store.presets[0]?.id ?? null;

		writeStore(store);
		return json({ success: true, active: store.active });
	} catch (e) {
		return json({ error: e.message }, { status: 500 });
	}
}
