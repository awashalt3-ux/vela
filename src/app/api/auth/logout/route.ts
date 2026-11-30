import { destroySession } from "@/lib/server/auth";
import { errorResponse } from "@/lib/server/errors";
import { assertSameOrigin } from "@/lib/server/http";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await destroySession();
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
