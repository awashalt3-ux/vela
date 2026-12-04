import { loginAccount, logoutAccount, registerAccount } from "@/lib/server/auth";
import { ApiError, errorResponse } from "@/lib/server/errors";
import { assertSameOrigin, clientIp, isJsonRequest } from "@/lib/server/http";
import { rateLimit, resetRateLimit } from "@/lib/server/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
/** Sans adresse fiable, tout le monde partage un compteur plus large. */
const SHARED_MAX_ATTEMPTS = 100;

async function guard(request: Request) {
  assertSameOrigin(request);
  if (!isJsonRequest(request)) {
    throw new ApiError(415, "Type de contenu non pris en charge.");
  }

  const ip = clientIp(request);
  const key = ip ? `auth:${ip}` : "auth:shared";
  const limit = rateLimit(key, ip ? MAX_ATTEMPTS : SHARED_MAX_ATTEMPTS, WINDOW_MS);
  if (!limit.ok) {
    throw new ApiError(
      429,
      "Trop de tentatives. Réessayez dans quelques minutes.",
    );
  }
  return key;
}

export async function POST(request: Request) {
  try {
    const key = await guard(request);
    const body = (await request.json().catch(() => ({}))) as {
      action?: unknown;
    };

    switch (body.action) {
      case "register": {
        const { action: _action, ...input } = body as Record<string, unknown>;
        const account = await registerAccount(input);
        resetRateLimit(key);
        return Response.json(
          { ok: true, account },
          { headers: { "Cache-Control": "no-store" } },
        );
      }
      case "login": {
        const { action: _action, ...input } = body as Record<string, unknown>;
        const account = await loginAccount(input);
        resetRateLimit(key);
        return Response.json(
          { ok: true, account },
          { headers: { "Cache-Control": "no-store" } },
        );
      }
      case "logout":
        await logoutAccount();
        return Response.json(
          { ok: true },
          { headers: { "Cache-Control": "no-store" } },
        );
      default:
        throw new ApiError(400, "Action inconnue.");
    }
  } catch (error) {
    return errorResponse(error);
  }
}
