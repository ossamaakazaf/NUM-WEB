import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const {
  createResendMailer,
  disabledMailer,
  invitationEmail,
} = require('../mail');
const { createApp } = require('../app');

describe('envoi d’e-mails', () => {
  it('appelle l’API Resend avec la clé et l’expéditeur', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true });
    const mailer = createResendMailer({
      apiKey: 're_test',
      from: 'NUMÉWEB <no-reply@numeweb.com>',
      fetchImpl,
    });
    await mailer.send({
      to: 'a@b.fr',
      subject: 'S',
      text: 'T',
      html: '<p>T</p>',
    });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.headers.Authorization).toBe('Bearer re_test');
    expect(JSON.parse(init.body)).toMatchObject({
      from: 'NUMÉWEB <no-reply@numeweb.com>',
      to: ['a@b.fr'],
    });
  });

  it('signale un envoi refusé', async () => {
    const mailer = createResendMailer({
      apiKey: 'x',
      from: 'x',
      fetchImpl: async () => ({
        ok: false,
        status: 403,
        text: async () => 'domaine non vérifié',
      }),
    });
    await expect(mailer.send({ to: 'a@b.fr' })).rejects.toThrow('403');
  });

  it('échappe le HTML dans les modèles', () => {
    const m = invitationEmail({
      organizationName: '<script>',
      inviterName: 'A & B',
      url: 'https://numeweb.com/invitation?jeton=x',
      days: 7,
    });
    expect(m.html).not.toContain('<script>');
    expect(m.html).toContain('A &amp; B');
    expect(m.text).toContain('https://numeweb.com/invitation?jeton=x');
  });

  it('sans service configuré, le mot de passe oublié est indisponible', async () => {
    const query = vi.fn();
    const app = createApp({
      getPool: () => ({ query }),
      mailer: disabledMailer,
    });
    const res = await request(app)
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'a@b.fr' });
    expect(res.status).toBe(503);
    expect(query).not.toHaveBeenCalled();
    const config = await request(app).get('/api/v1/auth/config');
    expect(config.body.emailEnabled).toBe(false);
  });
});
