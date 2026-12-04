import { timingSafeEqual } from "node:crypto";
import { ApiError, errorResponse } from "@/lib/server/errors";
import { notifyDueTasks } from "@/lib/server/reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Planificateur : crée les rappels d'échéance du jour.
 *
 * La route n'utilise pas la session (un planificateur n'a pas de cookie) mais
 * exige `CRON_SECRET` dans l'en-tête `Authorization`.
 */
async function run(request: Request) {
  try {
    const secret = process.env.CRON_SECRET?.trim();
    if (!secret) {
      throw new ApiError(503, "CRON_SECRET doit être défini pour activer les rappels.");
    }

    const provided = request.headers.get("authorization") ?? "";
    const actual = Buffer.from(provided);
    const expected = Buffer.from(secret);
    if (
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    ) {
      throw new ApiError(401, "Jeton de planification invalide.");
    }

    const result = await notifyDueTasks();
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
