/**
 * The content editor (Sveltia CMS) behind `/admin`. `serveAdmin` answers every
 * file under `/admin/`: the editor page, its configuration, and the one-time
 * setup pair used while switching to single sign-in ("Additions").
 *
 * Access is HTTP Basic (`editor` / `CMS_PASSWORD`) until Additions is active.
 * Without a password the editor is unavailable rather than open.
 */
import { createHash, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { mediaOrigin } from "@/lib/media";

// Read from the checkout rather than bundled: `next.config.ts` lists this folder in
// `outputFileTracingIncludes` so the two files are deployed with the route.
const cmsFile = (name: string) => readFileSync(join(process.cwd(), "src/lib/server/cms", name), "utf8");
const config = cmsFile("config.yml");
const index = cmsFile("index.html");

const headers = {
  "Cache-Control": "private, no-store",
  Vary: "Authorization",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'none'",
};

const text = (body: string, status: number, extra?: Record<string, string>) =>
  new Response(body, { status, headers: { ...headers, ...extra } });

const digest = (value: string) => createHash("sha256").update(value).digest();

/** True when the request carries `editor:<password>` as Basic credentials. */
function authorized(request: Request, password: string) {
  const credentials = /^Basic (\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
  const expected = Buffer.from(`editor:${password}`, "utf8").toString("base64");
  return timingSafeEqual(digest(credentials), digest(expected));
}

/** `config.yml` for this deployment: its branch, sign-in method and, when configured, the R2 media library. */
function cmsConfig(branch: string, additionsOrigin: string) {
  let yaml = config.replace(/^  branch: main$/m, () => `  branch: ${JSON.stringify(branch)}`);
  if (additionsOrigin) {
    yaml = yaml.replace(
      /^  auth_methods: \[token\]$/m,
      () => `  auth_type: additions\n  base_url: ${JSON.stringify(additionsOrigin)}`,
    );
  }
  const { CMS_R2_ACCOUNT_ID, CMS_R2_BUCKET, CMS_R2_ACCESS_KEY_ID } = process.env;
  const publicUrl = mediaOrigin(process.env.NEXT_PUBLIC_R2_MEDIA_ORIGIN);
  if (!CMS_R2_ACCOUNT_ID || !CMS_R2_BUCKET || !CMS_R2_ACCESS_KEY_ID || !publicUrl) return yaml;

  const library = {
    account_id: CMS_R2_ACCOUNT_ID,
    bucket: CMS_R2_BUCKET,
    access_key_id: CMS_R2_ACCESS_KEY_ID,
    public_url: publicUrl,
    label: "Cloudflare R2",
  };
  return (
    yaml +
    "\nmedia_libraries:\n  cloudflare_r2:\n" +
    Object.entries(library)
      .map(([key, value]) => `    ${key}: ${JSON.stringify(value)}\n`)
      .join("")
  );
}

/** The response for `/admin/<file>`. */
export function serveAdmin(request: Request, file: string) {
  const setup = file === "setup.html" || file === "setup-config.yml";
  const isIndex = file === "index.html" || file === "setup.html";
  if (!isIndex && file !== "config.yml" && file !== "setup-config.yml") return text("Not found", 404);

  // A preview deployment edits its own branch and always signs in with the password.
  const preview = process.env.VERCEL_ENV === "preview";
  const branch = preview ? process.env.VERCEL_GIT_COMMIT_REF : "main";
  const additionsOrigin = preview ? "" : mediaOrigin(process.env.CMS_ADDITIONS_ORIGIN);
  const additionsActive = additionsOrigin !== "" && process.env.CMS_ADDITIONS_ACTIVE === "true";
  // The setup pair exists only between configuring Additions and activating it.
  if (setup && (!additionsOrigin || additionsActive)) return text("Not found", 404);

  if (!branch) return text("The content editor is unavailable.", 503);
  if (!additionsActive) {
    const password = process.env.CMS_PASSWORD;
    if (!password || (preview && branch === "main")) return text("The content editor is unavailable.", 503);
    if (!authorized(request, password)) {
      return text("Enter the CMS credentials to continue.", 401, {
        "WWW-Authenticate": 'Basic realm="SveltePage CMS", charset="UTF-8"',
      });
    }
  }

  if (isIndex) {
    const html = setup ? index.replace("/admin/config.yml", "/admin/setup-config.yml") : index;
    return text(html, 200, { "Content-Type": "text/html; charset=utf-8" });
  }
  return text(cmsConfig(branch, setup || additionsActive ? additionsOrigin : ""), 200, {
    "Content-Type": "application/yaml; charset=utf-8",
  });
}
