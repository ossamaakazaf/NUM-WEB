import { NextResponse } from "next/server";
import { SESSION_COOKIE, looksLikeToken } from "./lib/server/session";

// Protège l'espace de gestion (factures, assistant Finance, compte) et ses API.
// Le middleware vérifie seulement la présence d'une session : sa validité est
// contrôlée par le backend à chaque appel (une session expirée renvoie 401,
// le navigateur est alors redirigé vers la connexion).
export function middleware(req) {
  if (looksLikeToken(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ ok: false, error: "Connectez-vous pour accéder à cette page." }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/connexion";
  url.search = "";
  url.searchParams.set("suite", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

// Runtime Node.js : sur Vercel, le middleware Edge échoue
// (« ReferenceError: __dirname is not defined », MIDDLEWARE_INVOCATION_FAILED).
export const config = {
  runtime: "nodejs",
  matcher: [
    "/espace/:path*",
    "/factures/:path*",
    "/assistant-finance/:path*",
    "/compte/:path*",
    "/api/factures/:path*",
    "/api/assistant-finance/:path*",
    "/api/compte/:path*",
  ],
};
