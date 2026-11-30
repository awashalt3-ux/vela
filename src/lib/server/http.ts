import { ApiError } from "@/lib/server/errors";

/**
 * Origin checks for state-changing API routes.
 *
 * Session cookies are `SameSite=Lax`, which already blocks cross-site POSTs,
 * but checking `Origin` adds a second line of defence (and keeps working if
 * the cookie policy is ever relaxed).
 */
export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return;

  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ApiError(403, "Origine non autorisée.");
  }

  if (originHost !== host) {
    throw new ApiError(403, "Origine non autorisée.");
  }
}

export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip") ?? "local";
}

/** Rejects simple cross-site form posts (which cannot set a JSON content type). */
export function isJsonRequest(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  return contentType.toLowerCase().includes("application/json");
}
