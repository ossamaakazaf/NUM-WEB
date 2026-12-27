// Traduction automatique : cache en base, un seul appel à l'IA par texte.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('traduction automatique du site', () => {
  let pool;
  let app;
  const calls = [];
  const translator = async (lang, texts) => {
    calls.push({ lang, texts });
    return texts.map((t) => `[${lang}] ${t}`);
  };

  beforeAll(async () => {
    const { Pool } = require('pg');
    const admin = new Pool({ connectionString: url });
    await admin.query(
      'drop schema if exists nw_tr cascade; create schema nw_tr',
    );
    await admin.end();
    pool = new Pool({ connectionString: url, options: '-c search_path=nw_tr' });
    await pool.query(
      fs.readFileSync(
        path.join(__dirname, '../../database/schema.sql'),
        'utf8',
      ),
    );
    const { createApp } = require('../app');
    app = createApp({
      getPool: () => pool,
      mailer: { enabled: false },
      billing: { enabled: false },
      translator,
    });
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  const post = (body) => request(app).post('/api/v1/translate').send(body);

  it('traduit une fois puis sert la traduction depuis la base', async () => {
    const r1 = await post({
      lang: 'en-GB',
      texts: ['Bonjour', 'Facture', 'Bonjour', ' '],
    });
    expect(r1.status).toBe(200);
    expect(r1.body.lang).toBe('en');
    expect(r1.body.translations).toEqual({
      Bonjour: '[en] Bonjour',
      Facture: '[en] Facture',
    });
    expect(calls).toHaveLength(1);
    expect(calls[0].texts).toEqual(['Bonjour', 'Facture']);

    const r2 = await post({ lang: 'en', texts: ['Facture', 'Client'] });
    expect(r2.body.translations).toEqual({
      Facture: '[en] Facture',
      Client: '[en] Client',
    });
    expect(calls).toHaveLength(2);
    expect(calls[1].texts).toEqual(['Client']);
  });

  it('ne traduit pas le français et refuse les demandes démesurées', async () => {
    const fr = await post({ lang: 'fr-FR', texts: ['Bonjour'] });
    expect(fr.body.translations).toEqual({});
    expect(calls).toHaveLength(2);

    const trop = await post({
      lang: 'de',
      texts: Array(20).fill('x'.repeat(2500)),
    });
    expect(trop.status).toBe(413);
    const mauvais = await post({ lang: 'pas une langue', texts: ['a'] });
    expect(mauvais.status).toBe(400);
  });

  it('garde le français si l’IA échoue', async () => {
    const { createTranslationService } = require('../translate/service');
    const svc = createTranslationService({
      getPool: () => pool,
      translator: async () => {
        throw new Error('panne');
      },
    });
    const out = await svc.translate('es', ['Nouveau texte', 'Facture']);
    expect(out.translations).toEqual({});
    expect(out.complete).toBe(false);
  });

  it('explique en clair l’état de la traduction', async () => {
    const r = await request(app).get('/api/v1/translate/status');
    expect(r.body.ok).toBe(true);
    expect(r.body.message).toMatch(/La traduction fonctionne/);

    const { createTranslationService } = require('../translate/service');
    const sansCle = createTranslationService({
      getPool: () => pool,
      translator: null,
    });
    expect((await sansCle.status()).message).toMatch(
      /OPENAI_API_KEY est absente/,
    );
    const refusee = createTranslationService({
      getPool: () => pool,
      translator: async () => {
        throw new Error('OpenAI 401 : invalid_api_key');
      },
    });
    expect((await refusee.status()).message).toMatch(
      /OpenAI refuse.*invalid_api_key/,
    );
  });
});
