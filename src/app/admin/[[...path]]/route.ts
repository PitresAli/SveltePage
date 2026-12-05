import { connection } from "next/server";
import { serveAdmin } from "@/lib/server/cms";

/** `/admin` and every file under it. Only GET (and HEAD) exist; the editor talks to GitHub directly. */
export async function GET(request: Request, { params }: RouteContext<"/admin/[[...path]]">) {
  // Never prerendered: the answer depends on the deployment's environment and the caller's credentials.
  await connection();
  const { path } = await params;
  if (!path) {
    // Prompt under /admin/ so browsers scope cached Basic credentials there.
    return new Response(null, {
      status: 307,
      headers: { Location: "/admin/index.html", "Cache-Control": "private, no-store" },
    });
  }
  return serveAdmin(request, path.join("/"));
}
