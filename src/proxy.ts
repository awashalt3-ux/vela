import { NextResponse, type NextRequest } from "next/server";
import { GATE_COOKIE } from "@/lib/session";

export function proxy(request: NextRequest) {
  const unlocked = request.cookies.has(GATE_COOKIE);
  const path = request.nextUrl.pathname;

  if (path === "/unlock") {
    if (unlocked) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  const isProtected = path.startsWith("/w/") || path === "/";
  if (!unlocked && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/unlock";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
