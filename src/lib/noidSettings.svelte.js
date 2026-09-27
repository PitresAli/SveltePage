import { browser } from '$app/environment';
import defaults from './noidSettings.json';

const STORAGE_KEY = 'noid-settings-v1';
const clone = (value) => JSON.parse(JSON.stringify(value));

function normalize(value, base) {
    if (Array.isArray(base)) {
        return base.map((item, i) => normalize(value?.[i], item));
    }
    if (base && typeof base === 'object') {
        return Object.fromEntries(
            Object.entries(base).map(([key, item]) => [key, normalize(value?.[key], item)])
        );
    }
    return typeof value === typeof base && value !== null ? value : base;
}

function createNoidSettings() {
    let profiles = $state(clone(defaults.profiles));
    let screenProfile = $state('desktop');
    let previewProfile = $state(null);
    let loading = $state(browser);
    let saving = $state(false);
    let loadError = $state('');

    if (browser) {
        const media = matchMedia('(max-width: 850px)');
        const updateScreen = () => { screenProfile = media.matches ? 'mobile' : 'desktop'; };
        updateScreen();
        media.addEventListener('change', updateScreen);
    }

    async function hydrate() {
        if (!browser) return;
        loading = true;
        loadError = '';
        try {
            const response = await fetch('/api/noid-settings', { cache: 'no-store' });
            let saved;
            if (response.ok) saved = await response.json();
            else if (response.status === 404) {
                const local = localStorage.getItem(STORAGE_KEY);
                saved = local ? JSON.parse(local) : null;
            } else throw new Error(`Settings request failed: ${response.status}`);
            if (saved?.profiles) profiles = normalize(saved.profiles, defaults.profiles);
        } catch (error) {
            loadError = 'Could not load NOID settings.';
            console.error(loadError, error);
        } finally {
            loading = false;
        }
    }

    if (browser) void hydrate();

    async function save() {
        if (!browser || loading || saving || loadError) return false;
        saving = true;
        try {
            const snapshot = { profiles: clone(profiles) };
            const response = await fetch('/api/noid-settings', {
                method: 'PUT', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(snapshot)
            });
            if (!response.ok || !(await response.json()).ok) return false;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
            return true;
        } catch (error) {
            console.error('Could not save NOID settings', error);
            return false;
        } finally {
            saving = false;
        }
    }

    async function saveToRepo() {
        if (!await save()) return false;
        saving = true;
        try {
            const response = await fetch('/api/noid-settings', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ profiles: clone(profiles) })
            });
            return response.ok && !!(await response.json()).ok;
        } catch (error) {
            console.error('Could not save NOID repo defaults', error);
            return false;
        } finally {
            saving = false;
        }
    }

    function resetProfile(mode = previewProfile || screenProfile) {
        profiles[mode] = clone(defaults.profiles[mode]);
    }

    function resetAll() {
        profiles = clone(defaults.profiles);
    }

    return {
        get values() { return profiles[previewProfile || screenProfile]; },
        get profiles() { return profiles; },
        get screenProfile() { return screenProfile; },
        get activeProfile() { return previewProfile || screenProfile; },
        get loading() { return loading; },
        get saving() { return saving; },
        get loadError() { return loadError; },
        setPreviewProfile(mode) { previewProfile = mode === 'desktop' || mode === 'mobile' ? mode : null; },
        hydrate, save, saveToRepo, resetProfile, resetAll
    };
}

export const noidSettings = createNoidSettings();
