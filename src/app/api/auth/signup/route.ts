import { signupUser } from "@/lib/server/auth";
import { errorResponse } from "@/lib/server/errors";
import { assertSameOrigin, clientIp } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";

const WINDOW_MS = 60 * 60 * 1000;
const MAX_ACCOUNTS = 10;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const limit = rateLimit(`signup:${clientIp(request)}`, MAX_ACCOUNTS, WINDOW_MS);
    if (!limit.ok) {
      return Response.json(
        { error: "Trop de créations de compte. Réessayez plus tard." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
      );
    }

    const body = (await request.json()) as {
      fullName?: unknown;
      email?: unknown;
      password?: unknown;
    };

    const user = await signupUser({
      fullName: typeof body.fullName === "string" ? body.fullName : "",
      email: typeof body.email === "string" ? body.email : "",
      password: typeof body.password === "string" ? body.password : "",
    });

    return Response.json(
      { user },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
