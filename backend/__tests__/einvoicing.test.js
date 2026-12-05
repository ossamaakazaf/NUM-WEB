import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { parseCii } = require('../einvoicing/parse-cii');
const { createSandboxPlatform } = require('../einvoicing/platforms/sandbox');
const { labelOf, BUYER_STATUSES } = require('../einvoicing/lifecycle');
const { computeInvoice } = require('../invoicing/compute');
const { buildCiiXml } = require('../invoicing/cii');

const address = { line1: '1 rue', postalCode: '75002', city: 'Paris' };
const invoice = {
  seller: { name: 'Vendeur & Co', siren: '732829320', address },
  buyer: { name: 'Acheteur', siren: '552100554', address },
  operationCategory: 'biens',
  issueDate: '2026-12-05',
  dueDate: '2027-01-04',
  lines: [
    { description: 'Article', quantity: 3, unitPrice: 9.99, vatRate: 5.5 },
    { description: 'Service', quantity: 1, unitPrice: 100, vatRate: 20 },
  ],
  paymentTerms: { latePenaltyRate: 10 },
  number: 'F-2026-00009',
};

describe('lecture d’une facture CII reçue', () => {
  it('retrouve les informations de la facture générée', () => {
    const xml = buildCiiXml({ ...invoice, ...computeInvoice(invoice.lines) });
    const p = parseCii(xml);
    expect(p.number).toBe('F-2026-00009');
    expect(p.issueDate).toBe('2026-12-05');
    expect(p.dueDate).toBe('2027-01-04');
    expect(p.seller).toMatchObject({
      name: 'Vendeur & Co',
      siren: '732829320',
    });
    expect(p.buyer.siren).toBe('552100554');
    expect(p.lines).toHaveLength(2);
    expect(p.totalHt).toBe(129.97);
    expect(p.totalTtc).toBe(151.62);
  });

  it('refuse un fichier qui n’est pas une facture', () => {
    expect(() => parseCii('<a/>')).toThrow();
  });
});

describe('plateforme bac à sable', () => {
  it('dépose puis fait progresser une facture', async () => {
    const p = createSandboxPlatform();
    const r = await p.sendInvoice({ xml: '<rsm:CrossIndustryInvoice/>' });
    expect(r.code).toBe(200);
    expect((await p.getStatus(r.platformId)).code).toBe(201);
    expect((await p.getStatus(r.platformId)).code).toBe(202);
    expect((await p.getStatus(r.platformId)).code).toBe(203);
    expect((await p.getStatus(r.platformId)).code).toBe(203);
  });

  it('rejette un format inconnu', async () => {
    const r = await createSandboxPlatform().sendInvoice({ xml: 'nope' });
    expect(r.code).toBe(213);
  });

  it('met à disposition puis acquitte les factures reçues', async () => {
    const p = createSandboxPlatform();
    const id = p.injectIncoming('<xml/>');
    expect(await p.listIncoming()).toHaveLength(1);
    await p.acknowledgeIncoming(id);
    expect(await p.listIncoming()).toHaveLength(0);
  });
});

describe('cycle de vie', () => {
  it('nomme les statuts', () => {
    expect(labelOf(212)).toBe('Encaissée');
    expect(BUYER_STATUSES).toContain(210);
    expect(BUYER_STATUSES).not.toContain(212);
  });
});
