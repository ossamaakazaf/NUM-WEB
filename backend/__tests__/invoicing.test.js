import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { computeInvoice } = require('../invoicing/compute');
const {
  isValidSiren,
  isValidSiret,
  frenchVatNumber,
} = require('../invoicing/siren');
const { formatInvoiceNumber } = require('../invoicing/numbering');
const { createApp } = require('../app');

// SIREN valides (clé de Luhn correcte)
const SELLER_SIREN = '732829320';
const BUYER_SIREN = '552100554';

const address = {
  line1: '1 rue de la Paix',
  postalCode: '75002',
  city: 'Paris',
};

function draft(overrides = {}) {
  return {
    seller: {
      name: 'NUMÉWEB SAS',
      siren: SELLER_SIREN,
      address,
      legalForm: 'SAS',
    },
    buyer: { name: 'Client SARL', siren: BUYER_SIREN, address },
    operationCategory: 'services',
    issueDate: '2026-12-05',
    dueDate: '2027-01-04',
    lines: [
      {
        description: 'Accompagnement marketing',
        quantity: 2,
        unitPrice: 450,
        vatRate: 20,
      },
      { description: 'Livre', quantity: 3, unitPrice: 9.99, vatRate: 5.5 },
    ],
    paymentTerms: { latePenaltyRate: 12.15 },
    ...overrides,
  };
}

describe('calcul des montants', () => {
  it('calcule HT, TVA par taux et TTC au centime près', () => {
    const r = computeInvoice(draft().lines);
    expect(r.totalHt).toBe(929.97);
    expect(r.vatBreakdown).toEqual([
      { rate: 20, baseHt: 900, vatAmount: 180 },
      { rate: 5.5, baseHt: 29.97, vatAmount: 1.65 },
    ]);
    expect(r.totalVat).toBe(181.65);
    expect(r.totalTtc).toBe(1111.62);
  });

  it('applique les remises de ligne', () => {
    const r = computeInvoice([
      { quantity: 1, unitPrice: 100, discount: 10, vatRate: 20 },
    ]);
    expect(r.lines[0].totalHt).toBe(90);
    expect(r.totalTtc).toBe(108);
  });

  it('évite les erreurs de flottants (0,1 + 0,2)', () => {
    const r = computeInvoice([
      { quantity: 1, unitPrice: 0.1, vatRate: 0 },
      { quantity: 1, unitPrice: 0.2, vatRate: 0 },
    ]);
    expect(r.totalHt).toBe(0.3);
  });
});

describe('identifiants entreprise', () => {
  it('valide SIREN et SIRET', () => {
    expect(isValidSiren(SELLER_SIREN)).toBe(true);
    expect(isValidSiren('732 829 320')).toBe(true);
    expect(isValidSiren('732829321')).toBe(false);
    expect(isValidSiret('73282932000074')).toBe(true);
    expect(isValidSiret('73282932000075')).toBe(false);
  });

  it('calcule le numéro de TVA intracommunautaire', () => {
    expect(frenchVatNumber('732829320')).toBe('FR44732829320');
  });

  it('formate le numéro de facture', () => {
    expect(formatInvoiceNumber(2026, 42)).toBe('F-2026-00042');
  });
});

describe('API /api/v1/invoices', () => {
  const KEY = 'cle-de-test';
  beforeEach(() => {
    process.env.INVOICING_API_KEY = KEY;
  });
  afterEach(() => {
    delete process.env.INVOICING_API_KEY;
  });

  const ACCOUNT = {
    userId: 1,
    email: 'a@numeweb.fr',
    name: 'Ana',
    role: 'owner',
    companyId: 10,
    companyName: 'NUMÉWEB SAS',
    siren: SELLER_SIREN,
  };
  // Session valide par défaut ; resolveSession remplacé pour les tests
  const appWith = (pool, account = ACCOUNT) =>
    createApp({ getPool: () => pool, resolveSession: async () => account });
  // La facture demandée appartient à l'entreprise (contrôle de /:id)
  const owns = { query: async () => ({ rows: [{}] }) };

  it('refuse sans session (401)', async () => {
    const res = await request(appWith({}, null))
      .get('/api/v1/invoices')
      .set('x-api-key', KEY);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('session');
  });

  it('ne liste que les factures de l’entreprise connectée', async () => {
    const query = vi.fn(async () => ({ rows: [] }));
    await request(appWith({ query }))
      .get('/api/v1/invoices')
      .set('x-api-key', KEY);
    expect(query.mock.calls[0][0]).toContain('company_id = $5');
    expect(query.mock.calls[0][1][4]).toBe(10);
  });

  it('cache la facture d’une autre entreprise (404)', async () => {
    const query = vi.fn(async () => ({ rows: [] }));
    const res = await request(appWith({ query }))
      .get('/api/v1/invoices/5')
      .set('x-api-key', KEY);
    expect(res.status).toBe(404);
    expect(query).toHaveBeenCalledWith(
      'select 1 from invoices where id = $1 and company_id = $2',
      ['5', 10],
    );
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('refuse un vendeur qui n’est pas l’entreprise connectée', async () => {
    const d = draft();
    d.seller.siren = BUYER_SIREN;
    const res = await request(appWith({}))
      .post('/api/v1/invoices')
      .set('x-api-key', KEY)
      .send(d);
    expect(res.status).toBe(400);
    expect(res.body.error).toContain(SELLER_SIREN);
  });

  it('refuse sans clé d’API', async () => {
    const res = await request(appWith({}))
      .post('/api/v1/invoices/preview')
      .send(draft());
    expect(res.status).toBe(401);
  });

  it('répond 503 si la facturation n’est pas configurée', async () => {
    delete process.env.INVOICING_API_KEY;
    const res = await request(appWith({}))
      .post('/api/v1/invoices/preview')
      .send(draft());
    expect(res.status).toBe(503);
  });

  it('aperçu : calcule sans enregistrer', async () => {
    const res = await request(appWith({}))
      .post('/api/v1/invoices/preview')
      .set('x-api-key', KEY)
      .send(draft());
    expect(res.status).toBe(200);
    expect(res.body.invoice.totalTtc).toBe(1111.62);
  });

  it('exige le SIREN du client (mention obligatoire 2026)', async () => {
    const d = draft();
    d.buyer.siren = '123456789';
    const res = await request(appWith({}))
      .post('/api/v1/invoices/preview')
      .set('x-api-key', KEY)
      .send(d);
    expect(res.status).toBe(400);
  });

  it('exige la catégorie d’opération', async () => {
    const d = draft();
    delete d.operationCategory;
    const res = await request(appWith({}))
      .post('/api/v1/invoices/preview')
      .set('x-api-key', KEY)
      .send(d);
    expect(res.status).toBe(400);
  });

  it('exige un motif d’exonération pour une ligne à 0 %', async () => {
    const d = draft({
      lines: [
        { description: 'Formation', quantity: 1, unitPrice: 100, vatRate: 0 },
      ],
    });
    const bad = await request(appWith({}))
      .post('/api/v1/invoices/preview')
      .set('x-api-key', KEY)
      .send(d);
    expect(bad.status).toBe(400);
    const ok = await request(appWith({}))
      .post('/api/v1/invoices/preview')
      .set('x-api-key', KEY)
      .send({
        ...d,
        vatExemptionReason: 'TVA non applicable, art. 293 B du CGI',
      });
    expect(ok.status).toBe(200);
  });

  it('crée une facture brouillon', async () => {
    const query = vi.fn(async (_sql, params) => ({
      rows: [
        {
          id: 1,
          status: 'draft',
          number: null,
          seller_siren: params[0],
          buyer_siren: params[1],
          total_ht: params[2],
          total_vat: params[3],
          total_ttc: params[4],
          data: params[5],
          company_id: params[6],
        },
      ],
    }));
    const res = await request(appWith({ query }))
      .post('/api/v1/invoices')
      .set('x-api-key', KEY)
      .send(draft());
    expect(res.status).toBe(201);
    expect(res.body.invoice.status).toBe('draft');
    expect(res.body.invoice.totalTtc).toBe(1111.62);
    expect(res.body.invoice.vatBreakdown).toHaveLength(2);
    expect(query.mock.calls[0][1][6]).toBe(10);
  });

  it('émet une facture et attribue le numéro', async () => {
    const row = {
      id: 7,
      status: 'draft',
      seller_siren: SELLER_SIREN,
      data: { issueDate: '2026-12-05' },
    };
    const client = {
      release: vi.fn(),
      query: vi.fn(async (sql, params) => {
        if (sql.includes('for update')) return { rows: [row] };
        if (sql.includes('invoice_counters'))
          return { rows: [{ last_seq: 3 }] };
        if (sql.startsWith('update'))
          return { rows: [{ ...row, status: 'issued', number: params[1] }] };
        return { rows: [] };
      }),
    };
    const res = await request(appWith({ ...owns, connect: async () => client }))
      .post('/api/v1/invoices/7/issue')
      .set('x-api-key', KEY);
    expect(res.status).toBe(200);
    expect(res.body.invoice.number).toBe('F-2026-00003');
    expect(client.query).toHaveBeenCalledWith('commit');
    expect(client.release).toHaveBeenCalled();
  });

  it('refuse de réémettre une facture déjà émise', async () => {
    const client = {
      release: vi.fn(),
      query: vi.fn(async (sql) =>
        sql.includes('for update')
          ? { rows: [{ id: 7, status: 'issued' }] }
          : { rows: [] },
      ),
    };
    const res = await request(appWith({ ...owns, connect: async () => client }))
      .post('/api/v1/invoices/7/issue')
      .set('x-api-key', KEY);
    expect(res.status).toBe(409);
    expect(client.query).toHaveBeenCalledWith('rollback');
  });
});
