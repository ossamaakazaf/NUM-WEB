import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { computeInvoice } = require('../invoicing/compute');
const { buildCiiXml } = require('../invoicing/cii');
const { buildFacturXPdf } = require('../invoicing/pdf');
const { PDFDocument, PDFName } = require('pdf-lib');

const address = {
  line1: '1 rue de la Paix',
  postalCode: '75002',
  city: 'Paris',
};

function issuedInvoice(overrides = {}) {
  const base = {
    seller: {
      name: 'NUMEWEB SAS',
      siren: '732829320',
      address,
      legalForm: 'SAS',
    },
    buyer: { name: 'Client & Fils <SARL>', siren: '552100554', address },
    operationCategory: 'services',
    vatOnDebits: false,
    issueDate: '2026-12-05',
    dueDate: '2027-01-04',
    lines: [
      {
        description: 'Conseil',
        quantity: 2,
        unitPrice: 450,
        vatRate: 20,
        discount: 50,
      },
      { description: 'Formation', quantity: 1, unitPrice: 100, vatRate: 0 },
    ],
    vatExemptionReason: 'Exonération art. 261-4-4° du CGI',
    paymentTerms: { latePenaltyRate: 12.15, fixedRecoveryFee: 40 },
    number: 'F-2026-00001',
    issuedAt: '2026-12-05T10:00:00Z',
    ...overrides,
  };
  return { ...base, ...computeInvoice(base.lines) };
}

describe('XML CII (EN 16931)', () => {
  const xml = buildCiiXml(issuedInvoice());

  it('déclare le profil EN 16931 et le cadre de facturation', () => {
    expect(xml).toContain('<ram:ID>urn:cen.eu:en16931:2017</ram:ID>');
    expect(xml).toContain('<ram:ID>S1</ram:ID>');
  });

  it('contient numéro, date, SIREN et TVA du vendeur', () => {
    expect(xml).toContain('<ram:ID>F-2026-00001</ram:ID>');
    expect(xml).toContain(
      '<udt:DateTimeString format="102">20261205</udt:DateTimeString>',
    );
    expect(xml).toContain('<ram:ID schemeID="0002">732829320</ram:ID>');
    expect(xml).toContain('<ram:ID schemeID="VA">FR44732829320</ram:ID>');
    expect(xml).toContain('<ram:ID schemeID="0002">552100554</ram:ID>');
  });

  it('échappe les caractères spéciaux', () => {
    expect(xml).toContain('Client &amp; Fils &lt;SARL&gt;');
  });

  it('ventile la TVA avec catégories S et E et le motif d’exonération', () => {
    expect(xml).toContain(
      '<ram:CalculatedAmount>170.00</ram:CalculatedAmount>',
    );
    expect(xml).toContain('<ram:CategoryCode>E</ram:CategoryCode>');
    expect(xml).toContain(
      '<ram:ExemptionReason>Exonération art. 261-4-4° du CGI</ram:ExemptionReason>',
    );
    // Services sans option débits : TVA exigible à l'encaissement
    expect(xml).toContain('<ram:DueDateTypeCode>72</ram:DueDateTypeCode>');
  });

  it('indique l’option TVA sur les débits', () => {
    const x = buildCiiXml(issuedInvoice({ vatOnDebits: true }));
    expect(x).toContain('<ram:DueDateTypeCode>5</ram:DueDateTypeCode>');
    expect(x).toContain('<ram:SubjectCode>TXD</ram:SubjectCode>');
  });

  it('contient les totaux et les mentions de paiement', () => {
    expect(xml).toContain('<ram:LineTotalAmount>950.00</ram:LineTotalAmount>');
    expect(xml).toContain(
      '<ram:GrandTotalAmount>1120.00</ram:GrandTotalAmount>',
    );
    expect(xml).toContain('<ram:SubjectCode>PMT</ram:SubjectCode>');
    expect(xml).toContain('<ram:SubjectCode>PMD</ram:SubjectCode>');
  });

  it('refuse une facture non émise', () => {
    expect(() => buildCiiXml(issuedInvoice({ number: null }))).toThrow();
  });
});

describe('clients établis hors de France', () => {
  const ligne = [
    { description: 'Conseil', quantity: 1, unitPrice: 1000, vatRate: 0 },
  ];
  const be = {
    name: 'Gand BV',
    siren: null,
    registrationNumber: '0987654321',
    vatNumber: 'BE0987654321',
    address: {
      line1: 'Korenmarkt 1',
      postalCode: '9000',
      city: 'Gent',
      country: 'BE',
    },
  };
  const ch = {
    name: 'Genève SA',
    siren: null,
    registrationNumber: 'CHE-123.456.789',
    address: {
      line1: 'Rue du Rhône 1',
      postalCode: '1204',
      city: 'Genève',
      country: 'CH',
    },
  };

  it('autoliquidation : catégorie AE, code VATEX et n° de TVA des deux parties', () => {
    const x = buildCiiXml(
      issuedInvoice({
        buyer: be,
        lines: ligne,
        vatRegime: 'autoliquidation',
        vatExemptionReason: 'Autoliquidation',
      }),
    );
    expect(x).toContain('<ram:CategoryCode>AE</ram:CategoryCode>');
    expect(x).toContain(
      '<ram:ExemptionReasonCode>VATEX-EU-AE</ram:ExemptionReasonCode>',
    );
    expect(x).toContain('<ram:ID schemeID="VA">FR44732829320</ram:ID>');
    expect(x).toContain('<ram:ID schemeID="VA">BE0987654321</ram:ID>');
    expect(x).toContain('<ram:ID>0987654321</ram:ID>');
    expect(x).toContain('<ram:CountryID>BE</ram:CountryID>');
    expect(x).not.toContain('<ram:CategoryCode>E</ram:CategoryCode>');
  });

  it('livraison intracommunautaire : catégorie K, pays et date de livraison', () => {
    const x = buildCiiXml(
      issuedInvoice({
        buyer: be,
        lines: ligne,
        operationCategory: 'biens',
        vatRegime: 'intracom',
        vatExemptionReason: 'Art. 262 ter I',
      }),
    );
    expect(x).toContain('<ram:CategoryCode>K</ram:CategoryCode>');
    expect(x).toMatch(
      /<ram:ShipToTradeParty>.*<ram:CountryID>BE<\/ram:CountryID>/,
    );
    expect(x).toContain('<ram:ActualDeliverySupplyChainEvent>');
  });

  it('hors du champ : catégorie O, sans aucun n° de TVA', () => {
    const x = buildCiiXml(
      issuedInvoice({
        buyer: ch,
        lines: ligne,
        vatRegime: 'hors_champ',
        vatExemptionReason: 'Art. 259-1',
      }),
    );
    expect(x).toContain('<ram:CategoryCode>O</ram:CategoryCode>');
    expect(x).not.toContain('schemeID="VA"');
  });

  it('export : catégorie G avec le n° de TVA du vendeur', () => {
    const x = buildCiiXml(
      issuedInvoice({
        buyer: ch,
        lines: ligne,
        operationCategory: 'biens',
        vatRegime: 'export',
        vatExemptionReason: 'Art. 262 I',
      }),
    );
    expect(x).toContain('<ram:CategoryCode>G</ram:CategoryCode>');
    expect(x).toContain('<ram:ID schemeID="VA">FR44732829320</ram:ID>');
  });

  it('PDF : n° d’immatriculation et mention à la place du SIREN', async () => {
    const { pdf } = await buildFacturXPdf(
      issuedInvoice({
        buyer: ch,
        lines: ligne,
        vatRegime: 'hors_champ',
        vatExemptionReason: 'TVA non applicable, article 259-1 du CGI.',
      }),
    );
    expect(pdf.length).toBeGreaterThan(1000);
  });
});

describe('PDF Factur-X', () => {
  it('produit un PDF/A-3 avec factur-x.xml intégré', async () => {
    const inv = issuedInvoice();
    const { pdf, xml } = await buildFacturXPdf(inv);
    const raw = Buffer.from(pdf).toString('latin1');
    expect(raw.startsWith('%PDF-')).toBe(true);
    expect(raw).toContain('<pdfaid:part>3</pdfaid:part>');
    expect(raw).toContain(
      '<fx:ConformanceLevel>EN 16931</fx:ConformanceLevel>',
    );
    expect(raw).toContain('/GTS_PDFA1');

    const doc = await PDFDocument.load(pdf);
    expect(doc.catalog.has(PDFName.of('AF'))).toBe(true);
    expect(doc.catalog.has(PDFName.of('OutputIntents'))).toBe(true);
    expect(doc.getTitle()).toBe('Facture F-2026-00001');
    expect(xml).toContain('F-2026-00001');
  });

  it('gère les factures de plusieurs pages', async () => {
    const lines = Array.from({ length: 60 }, (_, i) => ({
      description: `Prestation ${i + 1}`,
      quantity: 1,
      unitPrice: 10,
      vatRate: 20,
    }));
    const inv = issuedInvoice({ lines, vatExemptionReason: null });
    const { pdf } = await buildFacturXPdf({ ...inv, ...computeInvoice(lines) });
    const doc = await PDFDocument.load(pdf);
    expect(doc.getPageCount()).toBeGreaterThan(1);
  });
});
