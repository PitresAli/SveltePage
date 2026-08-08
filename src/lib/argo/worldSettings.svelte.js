import defaults from "./world.default.json";

export const WORLD_STORAGE_KEY = "argo-world-v18";
export const WORLD_REPO_PATH = "src/lib/argo/world.default.json";

const RECORDED_KEYS = ["colors", "caustics", "fog", "particles", "glass", "vehicle", "camera", "render", "liquidFilter"];

function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
}

function loadInitial() {
    const base = deepClone(defaults);
    if (typeof localStorage === "undefined") return base;
    try {
        const raw = localStorage.getItem(WORLD_STORAGE_KEY);
        if (!raw) return base;
        const saved = JSON.parse(raw);
        for (const key of RECORDED_KEYS) {
            if (saved && typeof saved[key] === "object" && saved[key] !== null) {
                base[key] = { ...base[key], ...saved[key] };
            }
        }
    } catch {
        // Invalid saved state, keep defaults.
    }
    return base;
}

export const world = $state(loadInitial());

export function saveWorldLocal() {
    if (typeof localStorage === "undefined") return;
    try {
        const payload = {};
        for (const key of RECORDED_KEYS) payload[key] = world[key];
        localStorage.setItem(WORLD_STORAGE_KEY, JSON.stringify(payload));
    } catch {
        // Storage full or unavailable.
    }
}

export async function saveWorldToRepo() {
    const payload = {};
    for (const key of RECORDED_KEYS) payload[key] = world[key];
    const res = await fetch("/api/world/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: payload }),
    });
    if (!res.ok) throw new Error(`save to repo failed: ${res.status}`);
    return res.json();
}

export function resetWorld() {
    const fresh = deepClone(defaults);
    for (const key of RECORDED_KEYS) {
        world[key] = deepClone(fresh[key]);
    }
    if (typeof localStorage !== "undefined") {
        localStorage.removeItem(WORLD_STORAGE_KEY);
    }
}

export function worldToJson() {
    const payload = {};
    for (const key of RECORDED_KEYS) payload[key] = world[key];
    return JSON.stringify(payload, null, 2);
}
