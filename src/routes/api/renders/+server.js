import { json } from '@sveltejs/kit';
import { dev } from '$app/environment';
import fs from 'fs';
import path from 'path';

/** Authoring endpoints — never writable from the deployed site. */
function devOnly() {
    return json({ error: 'Not available' }, { status: 403 });
}

const RENDERS_DIR = path.resolve('static/renders');

/** GET — list all saved renders */
export async function GET() {
    try {
        if (!fs.existsSync(RENDERS_DIR)) return json({ renders: [] });
        const files = fs.readdirSync(RENDERS_DIR)
            .filter(f => f.endsWith('.png') || f.endsWith('.webp') || f.endsWith('.jpg'))
            .map(f => {
                const stat = fs.statSync(path.join(RENDERS_DIR, f));
                return {
                    name: f,
                    url: `/renders/${f}`,
                    created: stat.mtimeMs,
                    size: stat.size
                };
            })
            .sort((a, b) => b.created - a.created);

        return json({ renders: files });
    } catch (e) {
        return json({ renders: [], error: e.message });
    }
}

/** POST — save a new render (base64 PNG data) */
export async function POST({ request }) {
    if (!dev) return devOnly();

    try {
        const { imageData, name } = await request.json();

        if (!imageData) {
            return json({ error: 'No image data provided' }, { status: 400 });
        }

        // imageData is a base64 data URL: "data:image/png;base64,..."
        const base64 = imageData.replace(/^data:image\/\w+;base64,/, '');
        const buffer = Buffer.from(base64, 'base64');

        // Generate filename from provided name or timestamp
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const safeBase = name
            ? path.basename(String(name))
                .replace(/\.[^.]+$/, '')
                .replace(/[^a-zA-Z0-9_-]+/g, '-')
                .replace(/^-+|-+$/g, '')
                .slice(0, 80)
            : '';
        const filename = safeBase ? `${safeBase}.png` : `render_${timestamp}.png`;
        const filepath = path.join(RENDERS_DIR, filename);

        fs.mkdirSync(RENDERS_DIR, { recursive: true });
        fs.writeFileSync(filepath, buffer);

        const stat = fs.statSync(filepath);
        return json({
            success: true,
            render: {
                name: filename,
                url: `/renders/${filename}`,
                created: stat.mtimeMs,
                size: stat.size
            }
        });
    } catch (e) {
        return json({ error: e.message }, { status: 500 });
    }
}

/** DELETE — remove a render by filename */
export async function DELETE({ request }) {
    if (!dev) return devOnly();

    try {
        const { name } = await request.json();
        if (!name) {
            return json({ error: 'No filename provided' }, { status: 400 });
        }

        // Sanitize filename to prevent directory traversal
        const safeName = path.basename(name);
        const filepath = path.join(RENDERS_DIR, safeName);

        if (fs.existsSync(filepath)) {
            fs.unlinkSync(filepath);
            return json({ success: true });
        } else {
            return json({ error: 'File not found' }, { status: 404 });
        }
    } catch (e) {
        return json({ error: e.message }, { status: 500 });
    }
}
