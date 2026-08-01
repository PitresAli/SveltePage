import { browser } from '$app/environment';
import defaults from './contactSettings.json';

const STORAGE_KEY = 'contact-settings-v2';

// Guarantee every structurally-required key exists, no matter what old or
// partially-saved localStorage contains. Arrays (rings.items) are rebuilt
// item-by-item so missing per-ring fields fall back to defaults.
function normalize(settings, base) {
    if (
        typeof settings !== 'object' || settings === null ||
        typeof base !== 'object' || base === null
    ) {
        return base;
    }
    const out = Array.isArray(base) ? [] : {};
    if (Array.isArray(base)) {
        for (let i = 0; i < Math.max(base.length, settings.length || 0); i++) {
            out[i] = normalize(settings[i], base[i]);
        }
        return out;
    }
    for (const key of Object.keys(base)) {
        if (settings[key] === undefined || settings[key] === null) {
            out[key] = JSON.parse(JSON.stringify(base[key]));
        } else if (typeof base[key] === 'object') {
            out[key] = normalize(settings[key], base[key]);
        } else {
            out[key] = settings[key];
        }
    }
    return out;
}

function createContactSettings() {
    let settings = $state(JSON.parse(JSON.stringify(defaults)));

    if (browser) {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                settings = normalize(
                    JSON.parse(saved),
                    JSON.parse(JSON.stringify(defaults)),
                );
            }
        } catch (e) {
            console.error('Error loading contact settings:', e);
        }
    }

    $effect.root(() => {
        $effect(() => {
            if (browser) {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
            }
        });
    });

    async function saveToFile() {
        try {
            const res = await fetch('/api/save-contact-settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(settings),
            });
            if (!res.ok) return false;
            const data = await res.json();
            return !!data.ok;
        } catch (e) {
            console.error('Save failed:', e);
            return false;
        }
    }

    function reset() {
        settings = JSON.parse(JSON.stringify(defaults));
    }
    return {
        get values() { return settings; },
        reset,
        saveToFile,
    };
}

export const contactSettings = createContactSettings();
