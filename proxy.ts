import { NextResponse, type NextRequest } from "next/server";

// Set the indexing directive on the legacy redirect itself.
export function proxy(request: NextRequest) {
  const target = request.nextUrl.clone();
  const suffix = target.pathname.slice("/adming".length);
  target.pathname = suffix && suffix !== "/" ? "/admin" + suffix : "/admin/database";
  return NextResponse.redirect(target, {
    headers: { "X-Robots-Tag": "noindex, nofollow" },
  });
}

export const config = { matcher: "/adming/:path*" };
