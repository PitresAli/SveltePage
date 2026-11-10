import { json } from "@sveltejs/kit";
import { dev } from "$app/environment";
import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const TARGET = "src/lib/argo/world.default.json";

export async function POST({ request }) {
    if (!dev) {
        return json({ ok: false, error: "Not available" }, { status: 403 });
    }

    let body;
    try {
        body = await request.json();
    } catch {
        return json({ ok: false, error: "invalid json" }, { status: 400 });
    }

    const settings = body?.settings;
    if (!settings || typeof settings !== "object") {
        return json({ ok: false, error: "missing settings" }, { status: 400 });
    }

    const root = path.resolve(
        path.dirname(fileURLToPath(import.meta.url)),
        "../../../../../",
    );
    const target = path.join(root, TARGET);

    try {
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, JSON.stringify(settings, null, 2), "utf8");
    } catch (err) {
        return json({ ok: false, error: String(err) }, { status: 500 });
    }

    return json({ ok: true, path: TARGET });
}
