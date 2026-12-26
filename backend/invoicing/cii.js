// Génération du XML Factur-X / ZUGFeRD au format UN/CEFACT CII,
// profil EN 16931 (le profil « COMFORT » de Factur-X).
// Ce XML est la partie lisible par les machines d'une facture électronique :
// il est intégré dans le PDF Factur-X, ou transmis seul (format CII).

const { frenchVatNumber } = require('./siren');

const PROFILE_EN16931 = 'urn:cen.eu:en16931:2017';

// Cadre de facturation (BT-23) de la réforme française selon la nature
// des opérations : B1 = biens, S1 = services, M1 = mixte.
const BUSINESS_PROCESS = { biens: 'B1', services: 'S1', mixte: 'M1' };

const escape = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const amount = (n) => Number(n).toFixed(2);
const quantity = (n) => String(Number(n));
const rate = (n) => Number(n).toFixed(2);

// Date au format 102 (AAAAMMJJ)
const date102 = (value) => {
  const d = new Date(value);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}`;
};

const dateTime = (tag, value) =>
  `<${tag}><udt:DateTimeString format="102">${date102(value)}</udt:DateTimeString></${tag}>`;

const tag = (name, value, attrs = '') =>
  value === undefined || value === null || value === ''
    ? ''
    : `<${name}${attrs}>${escape(value)}</${name}>`;

// Catégorie de TVA : S = taux normal/réduit, E = exonéré
const vatCategory = (vatRate) => (Number(vatRate) > 0 ? 'S' : 'E');

function address(a) {
  return (
    '<ram:PostalTradeAddress>' +
    tag('ram:PostcodeCode', a.postalCode) +
    tag('ram:LineOne', a.line1) +
    tag('ram:LineTwo', a.line2) +
    tag('ram:CityName', a.city) +
    tag('ram:CountryID', a.country || 'FR') +
    '</ram:PostalTradeAddress>'
  );
}

function tradeParty(name, party, { forceVat = false } = {}) {
  const country = party.address.country || 'FR';
  let vat = party.vatNumber;
  if (!vat && forceVat && country === 'FR') vat = frenchVatNumber(party.siren);
  return (
    `<${name}>` +
    tag('ram:Name', party.name) +
    // SIREN, schéma ICD 0002
    `<ram:SpecifiedLegalOrganization>${tag('ram:ID', party.siren, ' schemeID="0002"')}</ram:SpecifiedLegalOrganization>` +
    address(party.address) +
    (party.email
      ? `<ram:URIUniversalCommunication>${tag('ram:URIID', party.email, ' schemeID="EM"')}</ram:URIUniversalCommunication>`
      : '') +
    (vat
      ? `<ram:SpecifiedTaxRegistration>${tag('ram:ID', vat, ' schemeID="VA"')}</ram:SpecifiedTaxRegistration>`
      : '') +
    `</${name}>`
  );
}

function lineItem(line, index) {
  const discount = Number(line.discount || 0);
  return (
    '<ram:IncludedSupplyChainTradeLineItem>' +
    `<ram:AssociatedDocumentLineDocument>${tag('ram:LineID', index + 1)}</ram:AssociatedDocumentLineDocument>` +
    `<ram:SpecifiedTradeProduct>${tag('ram:Name', line.description)}</ram:SpecifiedTradeProduct>` +
    '<ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice>' +
    tag('ram:ChargeAmount', Number(line.unitPrice).toFixed(4)) +
    '</ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement>' +
    // C62 = unité (code UN/ECE Rec. 20)
    `<ram:SpecifiedLineTradeDelivery>${tag('ram:BilledQuantity', quantity(line.quantity), ' unitCode="C62"')}</ram:SpecifiedLineTradeDelivery>` +
    '<ram:SpecifiedLineTradeSettlement>' +
    '<ram:ApplicableTradeTax>' +
    tag('ram:TypeCode', 'VAT') +
    tag('ram:CategoryCode', vatCategory(line.vatRate)) +
    tag('ram:RateApplicablePercent', rate(line.vatRate)) +
    '</ram:ApplicableTradeTax>' +
    (discount > 0
      ? '<ram:SpecifiedTradeAllowanceCharge>' +
        '<ram:ChargeIndicator><udt:Indicator>false</udt:Indicator></ram:ChargeIndicator>' +
        tag('ram:ActualAmount', amount(discount)) +
        tag('ram:Reason', 'Remise') +
        '</ram:SpecifiedTradeAllowanceCharge>'
      : '') +
    '<ram:SpecifiedTradeSettlementLineMonetarySummation>' +
    tag('ram:LineTotalAmount', amount(line.totalHt)) +
    '</ram:SpecifiedTradeSettlementLineMonetarySummation>' +
    '</ram:SpecifiedLineTradeSettlement>' +
    '</ram:IncludedSupplyChainTradeLineItem>'
  );
}

// Notes réglementaires (codes sujets UNTDID 4451) exigées par les règles françaises
function notes(invoice) {
  const terms = invoice.paymentTerms;
  const list = [
    [
      'PMD',
      `En cas de retard de paiement, pénalités au taux annuel de ${terms.latePenaltyRate} %.`,
    ],
    [
      'PMT',
      `Indemnité forfaitaire pour frais de recouvrement en cas de retard de paiement : ${terms.fixedRecoveryFee ?? 40} €.`,
    ],
    [
      'AAB',
      terms.earlyPaymentDiscount || 'Pas d’escompte pour paiement anticipé',
    ],
  ];
  if (
    invoice.seller.legalForm ||
    invoice.seller.shareCapital ||
    invoice.seller.rcs
  ) {
    const parts = [
      invoice.seller.legalForm,
      invoice.seller.shareCapital != null
        ? `au capital de ${invoice.seller.shareCapital} €`
        : null,
      invoice.seller.rcs,
    ].filter(Boolean);
    list.push(['ABL', parts.join(' – ')]);
  }
  if (invoice.vatOnDebits)
    list.push(['TXD', 'Option pour le paiement de la TVA d’après les débits']);
  if (invoice.notes) list.push(['AAI', invoice.notes]);
  return list
    .map(
      ([code, content]) =>
        `<ram:IncludedNote>${tag('ram:Content', content)}${tag('ram:SubjectCode', code)}</ram:IncludedNote>`,
    )
    .join('');
}

// Date d'exigibilité de la TVA (BT-8) : 5 = date de facture (option débits),
// 72 = date de paiement (prestations de services sans option).
function vatDueDateCode(invoice) {
  if (invoice.vatOnDebits) return '5';
  if (invoice.operationCategory === 'services') return '72';
  return null;
}

function headerTax(invoice, v) {
  const code = vatDueDateCode(invoice);
  const category = vatCategory(v.rate);
  return (
    '<ram:ApplicableTradeTax>' +
    tag('ram:CalculatedAmount', amount(v.vatAmount)) +
    tag('ram:TypeCode', 'VAT') +
    (category === 'E'
      ? tag('ram:ExemptionReason', invoice.vatExemptionReason)
      : '') +
    tag('ram:BasisAmount', amount(v.baseHt)) +
    tag('ram:CategoryCode', category) +
    (code ? tag('ram:DueDateTypeCode', code) : '') +
    tag('ram:RateApplicablePercent', rate(v.rate)) +
    '</ram:ApplicableTradeTax>'
  );
}

/**
 * @param {object} invoice facture émise : données validées + montants calculés
 *   (lines[].totalHt, vatBreakdown, totalHt, totalVat, totalTtc) + number.
 */
function buildCiiXml(invoice) {
  if (!invoice.number)
    throw new Error(
      'La facture doit être émise (avec un numéro) avant cette opération.',
    );
  const cur = invoice.currency || 'EUR';
  const hasStandardRate = invoice.vatBreakdown.some((v) => Number(v.rate) > 0);

  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rsm:CrossIndustryInvoice' +
    ' xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"' +
    ' xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100"' +
    ' xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"' +
    ' xmlns:xs="http://www.w3.org/2001/XMLSchema"' +
    ' xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">' +
    '<rsm:ExchangedDocumentContext>' +
    `<ram:BusinessProcessSpecifiedDocumentContextParameter>${tag('ram:ID', BUSINESS_PROCESS[invoice.operationCategory])}</ram:BusinessProcessSpecifiedDocumentContextParameter>` +
    `<ram:GuidelineSpecifiedDocumentContextParameter>${tag('ram:ID', PROFILE_EN16931)}</ram:GuidelineSpecifiedDocumentContextParameter>` +
    '</rsm:ExchangedDocumentContext>' +
    '<rsm:ExchangedDocument>' +
    tag('ram:ID', invoice.number) +
    tag('ram:TypeCode', '380') + // 380 = facture commerciale
    dateTime('ram:IssueDateTime', invoice.issueDate) +
    notes(invoice) +
    '</rsm:ExchangedDocument>' +
    '<rsm:SupplyChainTradeTransaction>' +
    invoice.lines.map(lineItem).join('') +
    '<ram:ApplicableHeaderTradeAgreement>' +
    tradeParty('ram:SellerTradeParty', invoice.seller, {
      forceVat: hasStandardRate,
    }) +
    tradeParty('ram:BuyerTradeParty', invoice.buyer) +
    '</ram:ApplicableHeaderTradeAgreement>' +
    '<ram:ApplicableHeaderTradeDelivery>' +
    (invoice.deliveryAddress
      ? `<ram:ShipToTradeParty>${tag('ram:Name', invoice.buyer.name)}${address(invoice.deliveryAddress)}</ram:ShipToTradeParty>`
      : '') +
    (invoice.deliveryDate
      ? `<ram:ActualDeliverySupplyChainEvent>${dateTime('ram:OccurrenceDateTime', invoice.deliveryDate)}</ram:ActualDeliverySupplyChainEvent>`
      : '') +
    '</ram:ApplicableHeaderTradeDelivery>' +
    '<ram:ApplicableHeaderTradeSettlement>' +
    tag('ram:InvoiceCurrencyCode', cur) +
    invoice.vatBreakdown.map((v) => headerTax(invoice, v)).join('') +
    `<ram:SpecifiedTradePaymentTerms>${dateTime('ram:DueDateDateTime', invoice.dueDate)}</ram:SpecifiedTradePaymentTerms>` +
    '<ram:SpecifiedTradeSettlementHeaderMonetarySummation>' +
    tag('ram:LineTotalAmount', amount(invoice.totalHt)) +
    tag('ram:TaxBasisTotalAmount', amount(invoice.totalHt)) +
    tag(
      'ram:TaxTotalAmount',
      amount(invoice.totalVat),
      ` currencyID="${escape(cur)}"`,
    ) +
    tag('ram:GrandTotalAmount', amount(invoice.totalTtc)) +
    tag('ram:DuePayableAmount', amount(invoice.totalTtc)) +
    '</ram:SpecifiedTradeSettlementHeaderMonetarySummation>' +
    '</ram:ApplicableHeaderTradeSettlement>' +
    '</rsm:SupplyChainTradeTransaction>' +
    '</rsm:CrossIndustryInvoice>\n'
  );
}

module.exports = { buildCiiXml, PROFILE_EN16931 };
