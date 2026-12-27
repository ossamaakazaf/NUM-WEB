// Lecture d'une facture reçue au format CII (XML seul ou extrait d'un Factur-X)
// pour l'enregistrer dans NUMEWEB.

const { XMLParser } = require('fast-xml-parser');

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  removeNSPrefix: true,
  parseTagValue: false,
  isArray: (name) =>
    [
      'IncludedSupplyChainTradeLineItem',
      'ApplicableTradeTax',
      'IncludedNote',
    ].includes(name),
});

const text = (v) => (v && typeof v === 'object' ? v['#text'] : v);
const num = (v) => (text(v) === undefined ? null : Number(text(v)));
const date = (v) => {
  const s = text(v?.DateTimeString);
  return s && /^\d{8}$/.test(s)
    ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`
    : null;
};

function party(p = {}) {
  const a = p.PostalTradeAddress || {};
  return {
    name: text(p.Name) || null,
    siren: text(p.SpecifiedLegalOrganization?.ID) || null,
    vatNumber: text(p.SpecifiedTaxRegistration?.ID) || null,
    email: text(p.URIUniversalCommunication?.URIID) || null,
    address: {
      line1: text(a.LineOne) || '',
      line2: text(a.LineTwo) || null,
      postalCode: text(a.PostcodeCode) || '',
      city: text(a.CityName) || '',
      country: text(a.CountryID) || 'FR',
    },
  };
}

function parseCii(xml) {
  const doc = parser.parse(xml);
  const root = doc.CrossIndustryInvoice;
  if (!root)
    throw new Error(
      'Ce fichier n’est pas une facture électronique au format CII.',
    );

  const header = root.ExchangedDocument || {};
  const tx = root.SupplyChainTradeTransaction || {};
  const agreement = tx.ApplicableHeaderTradeAgreement || {};
  const settlement = tx.ApplicableHeaderTradeSettlement || {};
  const totals =
    settlement.SpecifiedTradeSettlementHeaderMonetarySummation || {};

  const lines = (tx.IncludedSupplyChainTradeLineItem || []).map((li) => {
    const s = li.SpecifiedLineTradeSettlement || {};
    return {
      description: text(li.SpecifiedTradeProduct?.Name) || '',
      quantity: num(li.SpecifiedLineTradeDelivery?.BilledQuantity),
      unitPrice: num(
        li.SpecifiedLineTradeAgreement?.NetPriceProductTradePrice?.ChargeAmount,
      ),
      vatRate: num(s.ApplicableTradeTax?.[0]?.RateApplicablePercent) ?? 0,
      totalHt: num(
        s.SpecifiedTradeSettlementLineMonetarySummation?.LineTotalAmount,
      ),
    };
  });

  const vatBreakdown = (settlement.ApplicableTradeTax || []).map((t) => ({
    rate: num(t.RateApplicablePercent) ?? 0,
    baseHt: num(t.BasisAmount),
    vatAmount: num(t.CalculatedAmount),
  }));

  const totalHt =
    num(totals.TaxBasisTotalAmount) ?? num(totals.LineTotalAmount);
  const totalTtc = num(totals.GrandTotalAmount);
  const totalVat =
    num(totals.TaxTotalAmount) ??
    (totalTtc != null && totalHt != null ? totalTtc - totalHt : null);

  const number = text(header.ID);
  const seller = party(agreement.SellerTradeParty);
  const buyer = party(agreement.BuyerTradeParty);
  if (!number || !seller.siren || totalTtc == null) {
    throw new Error(
      'Cette facture est incomplète : il manque le numéro, le SIREN du vendeur ou le total.',
    );
  }

  return {
    number,
    typeCode: text(header.TypeCode),
    issueDate: date(header.IssueDateTime),
    dueDate: date(settlement.SpecifiedTradePaymentTerms?.DueDateDateTime),
    currency: text(settlement.InvoiceCurrencyCode) || 'EUR',
    seller,
    buyer,
    lines,
    vatBreakdown,
    totalHt,
    totalVat,
    totalTtc,
    duePayable: num(totals.DuePayableAmount) ?? totalTtc,
  };
}

module.exports = { parseCii };
