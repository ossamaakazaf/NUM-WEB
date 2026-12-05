import { NextResponse } from "next/server";
import { ACCESS_COOKIE, isValidAccessToken } from "./lib/server/access";

// Protège l'espace de gestion (factures, assistant Finance) et ses API.
export async function middleware(req) {
  const token = req.cookies.get(ACCESS_COOKIE)?.value;
  if (await isValidAccessToken(token)) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ ok: false, error: "Accès non autorisé" }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/connexion";
  url.searchParams.set("suite", req.nextUrl.pathname);
  return NextResponse.redirect(url);
}

// Runtime Node.js : sur Vercel, le middleware Edge échoue
// (« ReferenceError: __dirname is not defined », MIDDLEWARE_INVOCATION_FAILED).
export const config = {
  runtime: "nodejs",
  matcher: ["/factures/:path*", "/assistant-finance/:path*", "/api/factures/:path*", "/api/assistant-finance/:path*"],
};
