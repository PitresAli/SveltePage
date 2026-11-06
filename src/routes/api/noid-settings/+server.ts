import { json } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const savedFile = resolve('.noid-settings.saved.json');

export function GET() {
    if (!existsSync(savedFile)) return json({ ok: false }, { status: 404 });
    try {
        return json(JSON.parse(readFileSync(savedFile, 'utf8')));
    } catch (error) {
        return json({ ok: false, error: String(error) }, { status: 500 });
    }
}

export async function PUT({ request }) {
    if (!dev) return json({ ok: false, error: 'Not available' }, { status: 403 });
    try {
        const body = await request.json();
        if (!body?.profiles?.desktop || !body?.profiles?.mobile) {
            return json({ ok: false, error: 'Both profiles are required.' }, { status: 400 });
        }
        writeFileSync(savedFile, JSON.stringify(body, null, 2) + '\n', 'utf8');
        return json({ ok: true });
    } catch (error) {
        return json({ ok: false, error: String(error) }, { status: 500 });
    }
}

export async function POST({ request }) {
    if (!dev) return json({ ok: false, error: 'Not available' }, { status: 403 });
    try {
        const body = await request.json();
        if (!body?.profiles?.desktop || !body?.profiles?.mobile) {
            return json({ ok: false, error: 'Both profiles are required.' }, { status: 400 });
        }
        writeFileSync(resolve('src/lib/noidSettings.json'), JSON.stringify(body, null, 2) + '\n', 'utf8');
        return json({ ok: true });
    } catch (error) {
        return json({ ok: false, error: String(error) }, { status: 500 });
    }
}
