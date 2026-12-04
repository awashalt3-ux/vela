import { ApiError, errorResponse } from "@/lib/server/errors";
import { publishChange } from "@/lib/server/events";
import { assertSameOrigin, isJsonRequest } from "@/lib/server/http";
import { handlers, isRpcMethod, mutates } from "@/lib/server/rpc";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 12 MB decoded + base64 overhead (~4/3) + JSON envelope. */
const MAX_BODY_BYTES = 18 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    if (!isJsonRequest(request)) {
      throw new ApiError(415, "Type de contenu non pris en charge.");
    }

    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      throw new ApiError(413, "La requête est trop volumineuse.");
    }

    const body = (await request.json()) as {
      method?: unknown;
      args?: unknown;
    };

    if (typeof body !== "object" || body === null) {
      throw new ApiError(400, "Requête invalide.");
    }
    if (typeof body.method !== "string" || !isRpcMethod(body.method)) {
      throw new ApiError(400, "Action inconnue.");
    }
    if (body.args !== undefined && !Array.isArray(body.args)) {
      throw new ApiError(400, "Arguments invalides.");
    }

    const args: unknown[] = Array.isArray(body.args) ? body.args : [];
    if (args.length > 20) {
      throw new ApiError(400, "Trop d'arguments.");
    }

    const result = await handlers[body.method](args);

    // Prévient les autres clients qu'il faut relire l'espace de travail.
    if (mutates(body.method)) publishChange();

    return Response.json(
      { result: result ?? null },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
