import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

/**
 * Redirige les visiteurs sans session vers l'écran de connexion.
 *
 * Le proxy ne vérifie que la présence du cookie : sa validité est contrôlée en
 * base par `getCurrentUser`, seule source de vérité.
 */
export function proxy(request: NextRequest) {
  const authenticated = request.cookies.has(SESSION_COOKIE);
  const path = request.nextUrl.pathname;

  if (path === "/login") {
    if (authenticated) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  const isProtected = path.startsWith("/w/") || path === "/";
  if (!authenticated && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
