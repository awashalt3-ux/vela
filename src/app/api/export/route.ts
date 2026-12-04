import { buildWorkspaceExport } from "@/lib/server/export";
import { errorResponse } from "@/lib/server/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Téléchargement des données d'un espace de travail (CSV ou JSON). */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const slug = url.searchParams.get("slug") ?? "";
    const format = url.searchParams.get("format") === "json" ? "json" : "csv";
    const file = await buildWorkspaceExport(slug, format);

    return new Response(file.body, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": `attachment; filename="${file.filename}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
