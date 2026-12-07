// Hachage des mots de passe avec scrypt (module crypto de Node, sans dépendance).
// Format stocké : scrypt$N$r$p$sel$empreinte (base64url).

const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);
const PARAMS = { N: 16384, r: 8, p: 1 };
const KEYLEN = 64;

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(String(password).normalize('NFKC'), salt, KEYLEN, {
    ...PARAMS,
    maxmem: 64 * 1024 * 1024,
  });
  return [
    'scrypt',
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    salt.toString('base64url'),
    key.toString('base64url'),
  ].join('$');
}

async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, N, r, p, salt, hash] = parts;
  const expected = Buffer.from(hash, 'base64url');
  const key = await scrypt(
    String(password).normalize('NFKC'),
    Buffer.from(salt, 'base64url'),
    expected.length,
    { N: Number(N), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024 },
  );
  return crypto.timingSafeEqual(key, expected);
}

// Empreinte factice : la vérification prend le même temps quand l'e-mail est inconnu.
let dummy;
async function dummyHash() {
  dummy ??= await hashPassword(crypto.randomBytes(16).toString('hex'));
  return dummy;
}

module.exports = { hashPassword, verifyPassword, dummyHash };
