import { json } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const savedSettingsFile = resolve('.contact-settings.saved.json');

export function GET() {
    if (!existsSync(savedSettingsFile)) {
        return json({ ok: false }, { status: 404 });
    }
    try {
        return json(JSON.parse(readFileSync(savedSettingsFile, 'utf8')));
    } catch (error) {
        return json({ ok: false, error: String(error) }, { status: 500 });
    }
}

export async function PUT({ request }) {
    if (!dev) return json({ ok: false, error: 'Not available' }, { status: 403 });
    try {
        const body = await request.json();
        if (!body?.profiles?.desktop || !body?.profiles?.mobile) {
            return json({ ok: false, error: 'Both desktop and mobile profiles are required.' }, { status: 400 });
        }
        writeFileSync(savedSettingsFile, JSON.stringify(body, null, 2) + '\n', 'utf8');
        return json({ ok: true });
    } catch (error) {
        return json({ ok: false, error: String(error) }, { status: 500 });
    }
}
