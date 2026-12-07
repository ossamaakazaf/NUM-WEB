import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { hashPassword, verifyPassword } = require('../auth/password');
const { hashToken, bearerToken } = require('../auth/sessions');
const { createApp } = require('../app');

describe('mots de passe', () => {
  it('hache avec un sel et vérifie', async () => {
    const a = await hashPassword('mot de passe solide');
    const b = await hashPassword('mot de passe solide');
    expect(a).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(a).not.toBe(b);
    expect(a).not.toContain('solide');
    expect(await verifyPassword('mot de passe solide', a)).toBe(true);
    expect(await verifyPassword('mauvais', a)).toBe(false);
    expect(await verifyPassword('x', 'n-importe-quoi')).toBe(false);
  });
});

describe('sessions', () => {
  it('ne garde que l’empreinte du jeton', () => {
    expect(hashToken('abc')).toHaveLength(64);
    expect(hashToken('abc')).not.toContain('abc');
  });

  it('lit le jeton Bearer', () => {
    const req = (v) => ({ get: () => v });
    expect(bearerToken(req('Bearer xyz'))).toBe('xyz');
    expect(bearerToken(req(''))).toBeNull();
    expect(bearerToken(req('Basic xyz'))).toBeNull();
  });
});

describe('API /api/v1/auth', () => {
  const KEY = 'cle-de-test';
  beforeEach(() => {
    process.env.INVOICING_API_KEY = KEY;
  });
  afterEach(() => {
    delete process.env.INVOICING_API_KEY;
  });

  it('exige la clé serveur', async () => {
    const res = await request(createApp({ getPool: () => ({}) }))
      .post('/api/v1/auth/login')
      .send({ email: 'a@b.fr', password: 'x' });
    expect(res.status).toBe(401);
  });

  it('refuse un mot de passe incorrect sans dire si l’e-mail existe', async () => {
    const hash = await hashPassword('le bon mot de passe');
    const pool = {
      query: vi.fn(async (_sql, [email]) => ({
        rows: email === 'connu@b.fr' ? [{ id: 1, password_hash: hash }] : [],
      })),
    };
    const app = createApp({ getPool: () => pool });
    const inconnu = await request(app)
      .post('/api/v1/auth/login')
      .set('x-api-key', KEY)
      .send({ email: 'inconnu@b.fr', password: 'le bon mot de passe' });
    const faux = await request(app)
      .post('/api/v1/auth/login')
      .set('x-api-key', KEY)
      .send({ email: 'Connu@B.fr', password: 'mauvais' });
    expect(inconnu.status).toBe(401);
    expect(faux.status).toBe(401);
    expect(faux.body.error).toBe(inconnu.body.error);
  });

  it('valide l’inscription (SIREN, mot de passe de 10 caractères)', async () => {
    const app = createApp({ getPool: () => ({}) });
    const base = {
      companyName: 'NUMÉWEB SAS',
      siren: '732829320',
      name: 'Ana',
      email: 'ana@numeweb.fr',
      password: 'assez-long-1',
    };
    const badSiren = await request(app)
      .post('/api/v1/auth/register')
      .set('x-api-key', KEY)
      .send({ ...base, siren: '123456789' });
    expect(badSiren.status).toBe(400);
    const court = await request(app)
      .post('/api/v1/auth/register')
      .set('x-api-key', KEY)
      .send({ ...base, password: 'court' });
    expect(court.status).toBe(400);
  });

  it('/me renvoie le compte de la session', async () => {
    const account = {
      userId: 1,
      email: 'ana@numeweb.fr',
      name: 'Ana',
      role: 'owner',
      companyId: 3,
      companyName: 'NUMÉWEB SAS',
      siren: '732829320',
    };
    const resolveSession = vi.fn(async (_db, token) =>
      token === 'jeton' ? account : null,
    );
    const app = createApp({ getPool: () => ({}), resolveSession });
    const ok = await request(app)
      .get('/api/v1/auth/me')
      .set('x-api-key', KEY)
      .set('Authorization', 'Bearer jeton');
    expect(ok.body.company).toEqual({
      id: 3,
      name: 'NUMÉWEB SAS',
      siren: '732829320',
    });
    const ko = await request(app)
      .get('/api/v1/auth/me')
      .set('x-api-key', KEY)
      .set('Authorization', 'Bearer autre');
    expect(ko.status).toBe(401);
  });
});
