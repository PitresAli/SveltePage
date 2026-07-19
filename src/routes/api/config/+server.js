import { json } from '@sveltejs/kit';
import fs from 'fs';
import path from 'path';

export async function POST({ request }) {
    try {
        const body = await request.json();
        
        if (!body.config) {
            return json({ success: false, error: 'No config provided' }, { status: 400 });
        }

        const configPath = path.resolve('src/lib/cloudConfig.json');
        
        // Write the config nicely formatted
        fs.writeFileSync(configPath, JSON.stringify(body.config, null, 2), 'utf8');

        return json({ success: true });
    } catch (error) {
        console.error('Failed to save config:', error);
        return json({ success: false, error: error.message }, { status: 500 });
    }
}
