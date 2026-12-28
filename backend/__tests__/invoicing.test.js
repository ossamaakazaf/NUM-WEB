import { describe, it, expect, vi } from 'vitest';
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
      name: 'NUMEWEB SAS',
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
  const TOKEN = 'jeton-de-test';
  const AUTH = `Bearer ${TOKEN}`;

  // Ligne renvoyée par la recherche de session : utilisateur de l'entreprise vendeuse
  const sessionRow = {
    id: 1,
    email: 'admin@numeweb.fr',
    name: 'Admin',
    role: 'owner',
    org_id: 1,
    org_siren: SELLER_SIREN,
    org_name: 'NUMEWEB SAS',
    org_profile: {},
  };
  const isSessionQuery = (sql) => sql.includes('from sessions s');

  // Pool simulé : répond à la recherche de session, délègue le reste
  const appWith = (pool = {}) =>
    createApp({
      getPool: () => ({
        ...pool,
        query: async (sql, params) => {
          if (isSessionQuery(sql)) return { rows: [sessionRow] };
          return pool.query ? pool.query(sql, params) : { rows: [] };
        },
      }),
    });

  it('refuse sans session', async () => {
    const res = await request(appWith())
      .post('/api/v1/invoices/preview')
      .send(draft());
    expect(res.status).toBe(401);
  });

  it('refuse une session inconnue ou expirée', async () => {
    const app = createApp({
      getPool: () => ({ query: async () => ({ rows: [] }) }),
    });
    const res = await request(app)
      .post('/api/v1/invoices/preview')
      .set('Authorization', AUTH)
      .send(draft());
    expect(res.status).toBe(401);
  });

  it('refuse une facture émise au nom d’une autre entreprise', async () => {
    const d = draft();
    d.seller.siren = BUYER_SIREN;
    const res = await request(appWith())
      .post('/api/v1/invoices/preview')
      .set('Authorization', AUTH)
      .send(d);
    expect(res.status).toBe(403);
  });

  it('aperçu : calcule sans enregistrer', async () => {
    const res = await request(appWith())
      .post('/api/v1/invoices/preview')
      .set('Authorization', AUTH)
      .send(draft());
    expect(res.status).toBe(200);
    expect(res.body.invoice.totalTtc).toBe(1111.62);
  });

  it('exige le SIREN du client (mention obligatoire 2026)', async () => {
    const d = draft();
    d.buyer.siren = '123456789';
    const res = await request(appWith())
      .post('/api/v1/invoices/preview')
      .set('Authorization', AUTH)
      .send(d);
    expect(res.status).toBe(400);
  });

  it('exige la catégorie d’opération', async () => {
    const d = draft();
    delete d.operationCategory;
    const res = await request(appWith())
      .post('/api/v1/invoices/preview')
      .set('Authorization', AUTH)
      .send(d);
    expect(res.status).toBe(400);
  });

  it('exige un motif d’exonération pour une ligne à 0 %', async () => {
    const d = draft({
      lines: [
        { description: 'Formation', quantity: 1, unitPrice: 100, vatRate: 0 },
      ],
    });
    const bad = await request(appWith())
      .post('/api/v1/invoices/preview')
      .set('Authorization', AUTH)
      .send(d);
    expect(bad.status).toBe(400);
    const ok = await request(appWith())
      .post('/api/v1/invoices/preview')
      .set('Authorization', AUTH)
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
        },
      ],
    }));
    const res = await request(appWith({ query }))
      .post('/api/v1/invoices')
      .set('Authorization', AUTH)
      .send(draft());
    expect(res.status).toBe(201);
    expect(res.body.invoice.status).toBe('draft');
    expect(res.body.invoice.totalTtc).toBe(1111.62);
    expect(res.body.invoice.vatBreakdown).toHaveLength(2);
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
    const res = await request(appWith({ connect: async () => client }))
      .post('/api/v1/invoices/7/issue')
      .set('Authorization', AUTH);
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
    const res = await request(appWith({ connect: async () => client }))
      .post('/api/v1/invoices/7/issue')
      .set('Authorization', AUTH);
    expect(res.status).toBe(409);
    expect(client.query).toHaveBeenCalledWith('rollback');
  });
});

describe('factures à des clients étrangers', () => {
  const { invoiceDraft } = require('../invoicing/schema');
  const check = (o) =>
    invoiceDraft.validate(o, { abortEarly: true, convert: true });
  const be = {
    name: 'Gand BV',
    vatNumber: 'be 0987.654.321',
    registrationNumber: '0987654321',
    address: {
      line1: 'Korenmarkt 1',
      postalCode: '9000',
      city: 'Gent',
      country: 'BE',
    },
  };
  const zero = [
    { description: 'Conseil', quantity: 1, unitPrice: 1000, vatRate: 0 },
  ];

  it('accepte un client belge sans SIREN, en autoliquidation, avec la mention', () => {
    const { error, value } = check(
      draft({ buyer: be, lines: zero, vatRegime: 'autoliquidation' }),
    );
    expect(error).toBeUndefined();
    expect(value.buyer.vatNumber).toBe('BE0987654321');
    expect(value.buyer.siren).toBeNull();
    expect(value.vatExemptionReason).toMatch(/283-2/);
  });

  it('exige toujours le SIREN d’un client établi en France', () => {
    const { error } = check(
      draft({ buyer: { name: 'X', address }, lines: zero }),
    );
    expect(error).toBeDefined();
  });

  it('refuse les régimes incohérents', () => {
    const msg = (o) => check(o).error?.message;
    expect(
      msg(
        draft({
          buyer: { ...be, vatNumber: null },
          lines: zero,
          vatRegime: 'autoliquidation',
        }),
      ),
    ).toMatch(/n° de TVA intracommunautaire est obligatoire/);
    expect(msg(draft({ buyer: be, vatRegime: 'autoliquidation' }))).toMatch(
      /mettez toutes les lignes à 0 %/,
    );
    expect(
      msg(draft({ buyer: be, lines: zero, vatRegime: 'hors_champ' })),
    ).toMatch(/hors de l’Union européenne/);
    expect(
      msg(draft({ buyer: be, lines: zero, vatRegime: 'intracom' })),
    ).toMatch(/livraisons de biens/);
    expect(
      msg(
        draft({
          buyer: { ...be, vatNumber: 'BE12' },
          lines: zero,
          vatRegime: 'autoliquidation',
        }),
      ),
    ).toMatch(/format attendu pour son pays/);
  });

  it('accepte un client suisse en TVA non applicable (art. 259-1)', () => {
    const { error, value } = check(
      draft({
        buyer: {
          name: 'Genève SA',
          address: {
            line1: 'Rue du Rhône 1',
            postalCode: '1204',
            city: 'Genève',
            country: 'CH',
          },
        },
        lines: zero,
        vatRegime: 'hors_champ',
      }),
    );
    expect(error).toBeUndefined();
    expect(value.vatExemptionReason).toMatch(/259-1/);
  });

  it('propose le régime selon le pays et les opérations', () => {
    const { suggestedRegime } = require('../invoicing/regimes');
    const { isEU } = require('../accounts/countries');
    expect(suggestedRegime('FR', 'services', { isEU })).toBe('france');
    expect(suggestedRegime('DE', 'services', { isEU })).toBe('autoliquidation');
    expect(suggestedRegime('DE', 'biens', { isEU })).toBe('intracom');
    expect(suggestedRegime('US', 'biens', { isEU })).toBe('export');
    expect(suggestedRegime('US', 'services', { isEU })).toBe('hors_champ');
  });
});

describe('n° de TVA et messages d’erreur', () => {
  const { invoiceDraft } = require('../invoicing/schema');
  const base = {
    seller: { name: 'A', siren: SELLER_SIREN, address },
    buyer: { name: 'B', siren: BUYER_SIREN, address },
    operationCategory: 'services',
    issueDate: '2026-12-26',
    dueDate: '2027-01-25',
    lines: [
      { description: 'Conseil', quantity: 1, unitPrice: 200, vatRate: 20 },
    ],
    paymentTerms: { latePenaltyRate: 12.15 },
  };
  const avecTva = (vatNumber) =>
    invoiceDraft.validate({ ...base, buyer: { ...base.buyer, vatNumber } });

  it('transforme un SIREN saisi en n° de TVA français', () => {
    expect(avecTva(BUYER_SIREN).value.buyer.vatNumber).toBe(
      frenchVatNumber(BUYER_SIREN),
    );
    expect(avecTva('96 552 100 554').value.buyer.vatNumber).toBe(
      'FR96552100554',
    );
    expect(avecTva('fr96552100554').value.buyer.vatNumber).toBe(
      'FR96552100554',
    );
    expect(avecTva('DE123456789').error).toBeUndefined();
  });

  it('explique les erreurs en vraies phrases', () => {
    const { messageFor } = require('../validation-messages');
    const msg = (o) => messageFor(invoiceDraft.validate(o).error.details[0]);
    expect(
      msg({ ...base, buyer: { ...base.buyer, vatNumber: 'FR12552100554' } }),
    ).toBe(
      'La clé du n° de TVA intracommunautaire du client ne correspond pas au numéro. Laissez le champ vide pour le calculer à partir du SIREN.',
    );
    expect(
      msg({ ...base, buyer: { ...base.buyer, vatNumber: '123' } }),
    ).toMatch(
      /^Le n° de TVA intracommunautaire du client n’est pas au bon format/,
    );
    expect(msg({ ...base, buyer: { ...base.buyer, siren: '123' } })).toBe(
      'Le SIREN du client n’est pas valide : il doit comporter 9 chiffres avec une clé de contrôle correcte.',
    );
    expect(
      msg({ ...base, lines: [{ ...base.lines[0], description: '' }] }),
    ).toBe('Le champ « Désignation » de la ligne 1 est obligatoire.');
    expect(msg({ ...base, seller: { ...base.seller, name: '' } })).toBe(
      'Le champ « Raison sociale » de votre entreprise est obligatoire.',
    );
    expect(msg({ ...base, dueDate: '2026-01-01' })).toBe(
      'La date d’échéance ne peut pas être antérieure à la date d’émission.',
    );
    expect(msg({ ...base, lines: [{ ...base.lines[0], vatRate: 0 }] })).toMatch(
      /^Une ligne est à 0 % de TVA : indiquez la mention d’exonération/,
    );
  });

  it('renvoie ces phrases dans les réponses de l’API', async () => {
    const app = createApp({ getPool: () => null, translator: null });
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'A',
        email: 'pas-un-email',
        password: 'motdepasse-solide',
        company: { name: 'X', siren: SELLER_SIREN },
        acceptTerms: true,
      });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe(
      'Le champ « Adresse e-mail » doit contenir une adresse e-mail valide, par exemple nom@entreprise.fr.',
    );
    expect(res.body.validation.body.message).toBe(res.body.error);
    const inconnue = await request(app).get('/api/v1/nulle-part');
    expect(inconnue.body.error).toBe(
      'Cette adresse n’existe pas sur le serveur NUMEWEB.',
    );
  });
});
