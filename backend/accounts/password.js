// Hachage des mots de passe avec scrypt (module crypto de Node, sans dépendance).
// Format stocké : scrypt$N$r$p$sel$empreinte (sel et empreinte en base64url).

const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);
const PARAMS = { N: 16384, r: 8, p: 1 };
const KEY_LENGTH = 64;

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, KEY_LENGTH, PARAMS);
  return [
    'scrypt',
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    salt.toString('base64url'),
    hash.toString('base64url'),
  ].join('$');
}

async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, N, r, p, salt, expected] = parts;
  const wanted = Buffer.from(expected, 'base64url');
  const hash = await scrypt(
    password,
    Buffer.from(salt, 'base64url'),
    wanted.length,
    {
      N: Number(N),
      r: Number(r),
      p: Number(p),
    },
  );
  return crypto.timingSafeEqual(hash, wanted);
}

// Empreinte factice : vérifier un e-mail inconnu prend le même temps qu'un vrai,
// pour ne pas révéler quels comptes existent.
let dummy;
async function verifyAgainstDummy(password) {
  dummy = dummy || (await hashPassword('mot-de-passe-factice'));
  await verifyPassword(password, dummy);
  return false;
}

module.exports = { hashPassword, verifyPassword, verifyAgainstDummy };
