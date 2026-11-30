import { lockApp, unlockApp } from "@/lib/server/auth";
import { ApiError, errorResponse } from "@/lib/server/errors";
import { assertSameOrigin, clientIp, isJsonRequest } from "@/lib/server/http";
import { rateLimit, resetRateLimit } from "@/lib/server/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    if (!isJsonRequest(request)) {
      throw new ApiError(415, "Type de contenu non pris en charge.");
    }

    const key = `gate:${clientIp(request)}`;
    const limit = rateLimit(key, MAX_ATTEMPTS, WINDOW_MS);
    if (!limit.ok) {
      return Response.json(
        { error: "Trop de tentatives. Réessayez dans quelques minutes." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      password?: unknown;
    };

    await unlockApp(typeof body.password === "string" ? body.password : "");
    resetRateLimit(key);

    return Response.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    await lockApp();
    return Response.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
