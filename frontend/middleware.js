import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "./lib/server/session";

// Espace de gestion : réservé aux visiteurs connectés. Le middleware vérifie
// seulement la présence du cookie ; le backend valide la session à chaque appel
// (une session expirée renvoie 401 et la page redirige vers /connexion).
export function middleware(req) {
  if (req.cookies.get(SESSION_COOKIE)?.value) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ ok: false, code: "session", error: "Connectez-vous pour continuer." }, { status: 401 });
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
  matcher: ["/factures/:path*", "/assistant-finance/:path*", "/api/factures/:path*", "/api/assistant-finance/:path*"],
};
