import { ACCESS_COOKIE, accessToken } from "../../../lib/server/access";

export async function POST(req) {
  const expected = process.env.NUMEWEB_ACCESS_CODE;
  if (!expected) {
    return Response.json(
      { ok: false, error: "NUMEWEB_ACCESS_CODE n’est pas configuré sur le serveur." },
      { status: 503 }
    );
  }
  const { code } = await req.json().catch(() => ({}));
  if (typeof code !== "string" || code !== expected) {
    await new Promise((r) => setTimeout(r, 500)); // ralentit les essais
    return Response.json({ ok: false, error: "Code d’accès incorrect." }, { status: 401 });
  }
  const res = Response.json({ ok: true });
  res.headers.append(
    "Set-Cookie",
    `${ACCESS_COOKIE}=${await accessToken()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }`
  );
  return res;
}

export async function DELETE() {
  const res = Response.json({ ok: true });
  res.headers.append("Set-Cookie", `${ACCESS_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  return res;
}
