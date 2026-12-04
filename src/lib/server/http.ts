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

/**
 * Adresse du client, ou `null` quand elle ne peut pas être déterminée de
 * façon fiable.
 *
 * `x-forwarded-for` est fourni par le client : un attaquant peut le faire
 * varier pour obtenir un compteur de limitation illimité. On ne l'accepte donc
 * que si l'application tourne derrière un proxy de confiance qui le réécrit
 * (`VELA_TRUST_PROXY=1`). Sinon toutes les requêtes partagent le même compteur.
 */
export function clientIp(request: Request): string | null {
  if (process.env.VELA_TRUST_PROXY !== "1") return null;

  // Le proxy le plus proche ajoute son entrée en dernier : c'est la seule
  // valeur qu'un client ne peut pas injecter.
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const last = forwarded.split(",").pop()?.trim();
    if (last) return last;
  }

  return request.headers.get("x-real-ip")?.trim() || null;
}

/** Rejects simple cross-site form posts (which cannot set a JSON content type). */
export function isJsonRequest(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  return contentType.toLowerCase().includes("application/json");
}
