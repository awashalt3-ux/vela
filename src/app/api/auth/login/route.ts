import { loginUser } from "@/lib/server/auth";
import { errorResponse } from "@/lib/server/errors";
import { assertSameOrigin, clientIp } from "@/lib/server/http";
import { rateLimit, resetRateLimit } from "@/lib/server/rate-limit";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const body = (await request.json()) as {
      email?: unknown;
      password?: unknown;
    };

    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const key = `login:${clientIp(request)}:${email}`;
    const emailKey = `login-email:${email}`;
    const limit = rateLimit(key, MAX_ATTEMPTS, WINDOW_MS);
    // A second, IP-independent counter prevents bypassing the limiter by
    // spoofing `x-forwarded-for`.
    const emailLimit = rateLimit(emailKey, MAX_ATTEMPTS * 2, WINDOW_MS);
    if (!limit.ok || !emailLimit.ok) {
      const retryAfter = Math.max(limit.retryAfter, emailLimit.retryAfter);
      return Response.json(
        { error: "Trop de tentatives. Réessayez dans quelques minutes." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      );
    }

    const user = await loginUser({
      email,
      password: typeof body.password === "string" ? body.password : "",
    });

    resetRateLimit(key);
    resetRateLimit(emailKey);

    return Response.json(
      { user },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
