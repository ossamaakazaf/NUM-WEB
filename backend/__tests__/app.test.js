import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { createApp } = require('../app');

function makeApp(query) {
  return createApp({ getPool: () => ({ query }) });
}

describe('API NUMÉWEB', () => {
  it('GET /health répond ok', async () => {
    const res = await request(makeApp(vi.fn())).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it('POST /api/v1/subscribe refuse un email invalide', async () => {
    const query = vi.fn();
    const res = await request(makeApp(query))
      .post('/api/v1/subscribe')
      .send({ email: 'pas-un-email' });
    expect(res.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  it('POST /api/v1/subscribe insère un abonné', async () => {
    const row = { id: 1, email: 'a@b.fr', created_at: '2026-01-01' };
    const query = vi.fn().mockResolvedValue({ rows: [row] });
    const res = await request(makeApp(query))
      .post('/api/v1/subscribe')
      .send({ email: 'a@b.fr' });
    expect(res.status).toBe(201);
    expect(res.body.subscriber).toEqual(row);
  });

  it('POST /api/v1/subscribe gère un email déjà inscrit', async () => {
    const query = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error('dup'), { code: '23505' }));
    const res = await request(makeApp(query))
      .post('/api/v1/subscribe')
      .send({ email: 'a@b.fr' });
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Email déjà inscrit');
  });

  it('ne publie pas la liste des e-mails abonnés', async () => {
    const query = vi.fn();
    const res = await request(makeApp(query)).get('/api/v1/subscribers');
    expect(res.status).toBe(404);
    expect(query).not.toHaveBeenCalled();
  });

  it('GET /api/v1/subscribers/count renvoie le total', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ count: 3 }] });
    const res = await request(makeApp(query)).get('/api/v1/subscribers/count');
    expect(res.body).toEqual({ ok: true, count: 3 });
  });

  it('route inconnue → 404', async () => {
    const res = await request(makeApp(vi.fn())).get('/nope');
    expect(res.status).toBe(404);
  });
});
