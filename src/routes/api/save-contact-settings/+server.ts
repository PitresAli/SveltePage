import { json } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export async function POST({ request }) {
    if (!dev) {
        return json({ ok: false, error: 'Not available' }, { status: 403 });
    }

    try {
        const body = await request.json();
        if (!body?.profiles?.desktop || !body?.profiles?.mobile) {
            return json({ ok: false, error: 'Both profiles are required.' }, { status: 400 });
        }
        const file = resolve('src/lib/contactSettings.json');
        writeFileSync(file, JSON.stringify(body, null, 4) + '\n', 'utf8');
        return json({ ok: true });
    } catch (e) {
        return json({ ok: false, error: String(e) }, { status: 500 });
    }
}
