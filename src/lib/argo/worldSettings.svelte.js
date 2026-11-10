import defaults from "./world.default.json";

export const WORLD_STORAGE_KEY = "argo-world-v26";
// v26 adds a screen-space camera lens with distortion-aware picking.
const LEGACY_STORAGE_KEYS = ["argo-world-v25", "argo-world-v24", "argo-world-v23", "argo-world-v22", "argo-world-v21", "argo-world-v20", "argo-world-v18"];
export const WORLD_REPO_PATH = "src/lib/argo/world.default.json";

const BASE_GROUPS = ["colors", "caustics", "fog", "particles", "glass", "vehicle", "camera", "cameraLens", "render", "liquidFilter", "text", "navGlass", "heroGlass", "columnLights", "challenges"];

function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
}

function loadInitial() {
    const base = deepClone(defaults);
    if (!base.mobile || typeof base.mobile !== "object") {
        base.mobile = {};
    }
    for (const group of BASE_GROUPS) {
        if (!base.mobile[group]) {
            base.mobile[group] = deepClone(base[group]);
        }
    }

    if (typeof localStorage === "undefined") return base;
    try {
        const raw = localStorage.getItem(WORLD_STORAGE_KEY)
            ?? LEGACY_STORAGE_KEYS.map((key) => localStorage.getItem(key)).find(Boolean);
        if (!raw) return base;
        const saved = JSON.parse(raw);
        for (const key of BASE_GROUPS) {
            if (saved && typeof saved[key] === "object" && saved[key] !== null) {
                base[key] = { ...base[key], ...saved[key] };
            }
        }
        if (saved && saved.mobile && typeof saved.mobile === "object") {
            for (const key of BASE_GROUPS) {
                if (saved.mobile[key] && typeof saved.mobile[key] === "object") {
                    base.mobile[key] = { ...base.mobile[key], ...saved.mobile[key] };
                }
            }
        }
    } catch {
        // Invalid saved state, keep defaults.
    }
    return base;
}

export const world = $state(loadInitial());

export const uiState = $state({
    editMode: null,
    screenIsMobile: false
});

if (typeof window !== "undefined") {
    const mql = window.matchMedia("(max-width: 700px)");
    uiState.screenIsMobile = mql.matches;
    mql.addEventListener("change", (e) => {
        uiState.screenIsMobile = e.matches;
    });
}

export function getEditProfile() {
    return uiState.editMode ?? (uiState.screenIsMobile ? "mobile" : "desktop");
}

export function getGroup(groupName) {
    const isMobile = getEditProfile() === "mobile";
    const base = world[groupName] || {};
    if (isMobile && world.mobile && world.mobile[groupName]) {
        return { ...base, ...world.mobile[groupName] };
    }
    return base;
}

export function saveWorldLocal() {
    if (typeof localStorage === "undefined") return;
    try {
        const payload = {};
        for (const key of BASE_GROUPS) payload[key] = world[key];
        payload.mobile = world.mobile;
        localStorage.setItem(WORLD_STORAGE_KEY, JSON.stringify(payload));
    } catch {
        // Storage full or unavailable.
    }
}

export async function saveWorldToRepo() {
    const payload = {};
    for (const key of BASE_GROUPS) payload[key] = world[key];
    payload.mobile = world.mobile;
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
    for (const key of BASE_GROUPS) {
        world[key] = deepClone(fresh[key]);
    }
    world.mobile = deepClone(fresh.mobile || {});
    if (typeof localStorage !== "undefined") {
        localStorage.removeItem(WORLD_STORAGE_KEY);
    }
}

export function worldToJson() {
    const payload = {};
    for (const key of BASE_GROUPS) payload[key] = world[key];
    payload.mobile = world.mobile;
    return JSON.stringify(payload, null, 2);
}
