// Génération d'une facture Factur-X : PDF/A-3b lisible par un humain,
// avec le XML CII (EN 16931) intégré sous le nom factur-x.xml.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  PDFDocument,
  PDFName,
  PDFHexString,
  PDFString,
  AFRelationship,
  rgb,
  degrees,
} = require('pdf-lib');
const fontkit = require('@pdf-lib/fontkit');
const { buildCiiXml } = require('./cii');
const { frenchVatNumber } = require('./siren');
const { isEU } = require('../accounts/countries');

const ASSETS = path.join(__dirname, 'assets');
const read = (f) => fs.readFileSync(path.join(ASSETS, f));
const FONT_REGULAR = read('LiberationSans-Regular.ttf');
const FONT_BOLD = read('LiberationSans-Bold.ttf');
const ICC = read('sRGB-v4.icc');

const OPERATION_LABELS = {
  biens: 'Livraison de biens',
  services: 'Prestation de services',
  mixte: 'Opération mixte (biens et services)',
};

const eur = (n) =>
  `${Number(n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`.replace(
    / | /g,
    ' ',
  );
const frDate = (v) =>
  new Date(v).toLocaleDateString('fr-FR', { timeZone: 'UTC' });
const xmlEscape = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Métadonnées XMP : identification PDF/A-3b + extension Factur-X
function xmpMetadata({ title, author, created, profile }) {
  const iso = created.toISOString().replace(/\.\d{3}Z$/, 'Z');
  return `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/">
   <pdfaid:part>3</pdfaid:part>
   <pdfaid:conformance>B</pdfaid:conformance>
  </rdf:Description>
  <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">
   <dc:format>application/pdf</dc:format>
   <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xmlEscape(title)}</rdf:li></rdf:Alt></dc:title>
   <dc:creator><rdf:Seq><rdf:li>${xmlEscape(author)}</rdf:li></rdf:Seq></dc:creator>
  </rdf:Description>
  <rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/">
   <pdf:Producer>NUMEWEB</pdf:Producer>
  </rdf:Description>
  <rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/">
   <xmp:CreatorTool>NUMEWEB</xmp:CreatorTool>
   <xmp:CreateDate>${iso}</xmp:CreateDate>
   <xmp:ModifyDate>${iso}</xmp:ModifyDate>
  </rdf:Description>
  <rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#">
   <fx:DocumentType>INVOICE</fx:DocumentType>
   <fx:DocumentFileName>factur-x.xml</fx:DocumentFileName>
   <fx:Version>1.0</fx:Version>
   <fx:ConformanceLevel>${profile}</fx:ConformanceLevel>
  </rdf:Description>
  <rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#">
   <pdfaExtension:schemas>
    <rdf:Bag>
     <rdf:li rdf:parseType="Resource">
      <pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema>
      <pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI>
      <pdfaSchema:prefix>fx</pdfaSchema:prefix>
      <pdfaSchema:property>
       <rdf:Seq>
        <rdf:li rdf:parseType="Resource"><pdfaProperty:name>DocumentFileName</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>Name of the embedded XML invoice file</pdfaProperty:description></rdf:li>
        <rdf:li rdf:parseType="Resource"><pdfaProperty:name>DocumentType</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>INVOICE</pdfaProperty:description></rdf:li>
        <rdf:li rdf:parseType="Resource"><pdfaProperty:name>Version</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>The actual version of the Factur-X XML schema</pdfaProperty:description></rdf:li>
        <rdf:li rdf:parseType="Resource"><pdfaProperty:name>ConformanceLevel</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>The conformance level of the embedded Factur-X data</pdfaProperty:description></rdf:li>
       </rdf:Seq>
      </pdfaSchema:property>
     </rdf:li>
    </rdf:Bag>
   </pdfaExtension:schemas>
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

// Petit moteur de mise en page : écrit du texte avec retour à la ligne.
function makeWriter(page, fonts) {
  const black = rgb(0.07, 0.09, 0.15);
  const grey = rgb(0.4, 0.43, 0.5);

  function wrap(text, font, size, width) {
    const out = [];
    for (const para of String(text).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const test = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(test, size) > width && line) {
          out.push(line);
          line = word;
        } else line = test;
      }
      out.push(line);
    }
    return out;
  }

  return {
    text(str, x, y, { size = 9, bold = false, color, width, align } = {}) {
      const font = bold ? fonts.bold : fonts.regular;
      const lines = width ? wrap(str, font, size, width) : [String(str)];
      lines.forEach((l, i) => {
        let dx = x;
        if (align === 'right') dx = x - font.widthOfTextAtSize(l, size);
        page.drawText(l, {
          x: dx,
          y: y - i * (size + 3),
          size,
          font,
          color: color || black,
        });
      });
      return y - lines.length * (size + 3);
    },
    line(x1, y, x2) {
      page.drawLine({
        start: { x: x1, y },
        end: { x: x2, y },
        thickness: 0.5,
        color: grey,
      });
    },
    grey,
  };
}

function partyLines(p, { withVat }) {
  const a = p.address;
  const vat =
    p.vatNumber ||
    (withVat && (a.country || 'FR') === 'FR' && p.siren
      ? frenchVatNumber(p.siren)
      : null);
  return [
    a.line1,
    a.line2,
    `${a.postalCode} ${a.city}${a.country && a.country !== 'FR' ? ` (${a.country})` : ''}`,
    p.siren
      ? `SIREN : ${p.siren}`
      : p.registrationNumber
        ? `N° d’immatriculation : ${p.registrationNumber}`
        : null,
    vat
      ? `${isEU(a.country || 'FR') ? 'TVA intracom.' : 'N° de TVA'} : ${vat}`
      : null,
    p.email,
  ].filter(Boolean);
}

// Vérifie qu'une image peut être intégrée au PDF (fichier non corrompu)
async function checkLogoForPdf(buf, mime) {
  try {
    const doc = await PDFDocument.create();
    if (mime === 'image/png') await doc.embedPng(buf);
    else await doc.embedJpg(buf);
    return true;
  } catch {
    return false;
  }
}

/**
 * @param invoice  facture complète (vendeur, client, lignes, totaux, numéro)
 * @param options.logo     { mime, content } : logo de l'entreprise, en haut à gauche
 * @param options.preview  aperçu avant émission : filigrane « APERÇU », sans XML intégré
 * @returns {Promise<{pdf: Uint8Array, xml: string}>}
 */
async function buildFacturXPdf(invoice, { logo = null, preview = false } = {}) {
  const xml = buildCiiXml(invoice);
  const created = invoice.issuedAt ? new Date(invoice.issuedAt) : new Date();
  const title = `Facture ${invoice.number}`;

  const doc = await PDFDocument.create({ updateMetadata: false });
  doc.registerFontkit(fontkit);
  const fonts = {
    regular: await doc.embedFont(FONT_REGULAR, { subset: true }),
    bold: await doc.embedFont(FONT_BOLD, { subset: true }),
  };

  // --- Contenu visuel
  let page = doc.addPage([595.28, 841.89]); // A4
  let w = makeWriter(page, fonts);
  const L = 50;
  const R = 545;
  let y = 790;

  // Logo : 160 × 56 points au plus, proportions conservées
  let yNom = y;
  if (logo) {
    const image =
      logo.mime === 'image/png'
        ? await doc.embedPng(logo.content)
        : await doc.embedJpg(logo.content);
    const scale = Math.min(160 / image.width, 56 / image.height, 1);
    const lw = image.width * scale;
    const lh = image.height * scale;
    page.drawImage(image, { x: L, y: 804 - lh, width: lw, height: lh });
    yNom = 804 - lh - 18;
  }
  w.text(invoice.seller.name, L, yNom, { size: 16, bold: true });
  w.text('FACTURE', R, y, { size: 18, bold: true, align: 'right' });
  let ys = yNom - 20;
  y -= 20;
  for (const l of partyLines(invoice.seller, { withVat: true }))
    ys = w.text(l, L, ys);
  const legal = [
    invoice.seller.legalForm,
    invoice.seller.shareCapital != null
      ? `capital ${eur(invoice.seller.shareCapital)}`
      : null,
    invoice.seller.rcs,
  ]
    .filter(Boolean)
    .join(' – ');
  if (legal) ys = w.text(legal, L, ys, { color: w.grey });

  let yr = y;
  yr = w.text(`N° ${invoice.number}`, R, yr, {
    size: 11,
    bold: true,
    align: 'right',
  });
  yr = w.text(`Date d’émission : ${frDate(invoice.issueDate)}`, R, yr, {
    align: 'right',
  });
  if (invoice.deliveryDate)
    yr = w.text(
      `Date de livraison / prestation : ${frDate(invoice.deliveryDate)}`,
      R,
      yr,
      {
        align: 'right',
      },
    );
  yr = w.text(`Échéance : ${frDate(invoice.dueDate)}`, R, yr, {
    align: 'right',
  });
  yr = w.text(OPERATION_LABELS[invoice.operationCategory], R, yr, {
    align: 'right',
  });

  y = Math.min(ys, yr) - 20;
  w.text('Facturé à', 320, y, { bold: true, color: w.grey });
  let yb = w.text(invoice.buyer.name, 320, y - 13, { size: 11, bold: true });
  for (const l of partyLines(invoice.buyer, { withVat: false }))
    yb = w.text(l, 320, yb);
  if (invoice.deliveryAddress) {
    const d = invoice.deliveryAddress;
    w.text('Adresse de livraison', L, y, { bold: true, color: w.grey });
    let yd = y - 13;
    for (const l of [d.line1, d.line2, `${d.postalCode} ${d.city}`].filter(
      Boolean,
    ))
      yd = w.text(l, L, yd);
    yb = Math.min(yb, yd);
  }
  y = yb - 20;

  // Tableau des lignes
  const cols = { desc: L, qty: 330, pu: 400, tva: 450, total: R };
  const header = () => {
    w.text('Désignation', cols.desc, y, { bold: true });
    w.text('Qté', cols.qty, y, { bold: true, align: 'right' });
    w.text('PU HT', cols.pu, y, { bold: true, align: 'right' });
    w.text('TVA', cols.tva, y, { bold: true, align: 'right' });
    w.text('Total HT', cols.total, y, { bold: true, align: 'right' });
    y -= 6;
    w.line(L, y, R);
    y -= 12;
  };
  header();
  for (const l of invoice.lines) {
    if (y < 200) {
      page = doc.addPage([595.28, 841.89]);
      w = makeWriter(page, fonts);
      y = 790;
      header();
    }
    const yAfter = w.text(
      l.discount > 0
        ? `${l.description}\nRemise : ${eur(l.discount)}`
        : l.description,
      cols.desc,
      y,
      { width: 250 },
    );
    w.text(String(l.quantity), cols.qty, y, { align: 'right' });
    w.text(eur(l.unitPrice), cols.pu, y, { align: 'right' });
    w.text(`${String(l.vatRate).replace('.', ',')} %`, cols.tva, y, {
      align: 'right',
    });
    w.text(eur(l.totalHt), cols.total, y, { align: 'right' });
    y = yAfter - 6;
  }
  w.line(L, y + 2, R);
  y -= 14;

  // Ventilation TVA et totaux
  const row = (label, value, opts = {}) => {
    w.text(label, 430, y, { ...opts, align: 'right' });
    w.text(value, R, y, { ...opts, align: 'right' });
    y -= (opts.size || 9) + 5;
  };
  row('Total HT', eur(invoice.totalHt));
  for (const v of invoice.vatBreakdown)
    row(
      `TVA ${String(v.rate).replace('.', ',')} % sur ${eur(v.baseHt)}`,
      eur(v.vatAmount),
    );
  row('Total TTC', eur(invoice.totalTtc), { bold: true, size: 11 });
  row('Net à payer', eur(invoice.totalTtc), { bold: true, size: 11 });
  y -= 10;

  // Mentions obligatoires
  const t = invoice.paymentTerms;
  const mentions = [
    `Date d’échéance du paiement : ${frDate(invoice.dueDate)}.`,
    `En cas de retard de paiement : pénalités au taux annuel de ${String(t.latePenaltyRate).replace('.', ',')} % et indemnité forfaitaire pour frais de recouvrement de ${t.fixedRecoveryFee ?? 40} € (art. L441-10 du Code de commerce).`,
    t.earlyPaymentDiscount || 'Pas d’escompte pour paiement anticipé.',
    invoice.vatExemptionReason,
    invoice.vatOnDebits
      ? 'Option pour le paiement de la TVA d’après les débits.'
      : null,
    invoice.notes,
  ].filter(Boolean);
  for (const m of mentions)
    y = w.text(m, L, y, { size: 8, color: w.grey, width: R - L }) - 2;

  // Pied de page
  doc.getPages().forEach((p, i, all) => {
    const fw = makeWriter(p, fonts);
    fw.text(
      `${invoice.seller.name} – SIREN ${invoice.seller.siren} – Facture électronique Factur-X (EN 16931) – page ${i + 1}/${all.length}`,
      L,
      30,
      { size: 7, color: fw.grey },
    );
  });

  // Aperçu : filigrane sur chaque page, et pas de XML (ce n'est pas une facture)
  if (preview) {
    for (const p of doc.getPages()) {
      p.drawText('APERÇU', {
        x: 150,
        y: 300,
        size: 110,
        font: fonts.bold,
        color: rgb(0.85, 0.89, 0.96),
        rotate: degrees(35),
        opacity: 0.55,
      });
      const fw = makeWriter(p, fonts);
      fw.text(
        'Aperçu : cette facture n’est pas encore émise. Son numéro sera attribué à l’émission.',
        L,
        822,
        { size: 8, color: rgb(0.15, 0.39, 0.92) },
      );
    }
    doc.setTitle('Aperçu de facture', { showInWindowTitleBar: true });
    doc.setProducer('NUMEWEB');
    return { pdf: await doc.save(), xml: null };
  }

  // --- Conformité PDF/A-3 + Factur-X
  doc.setTitle(title, { showInWindowTitleBar: true });
  doc.setAuthor(invoice.seller.name);
  doc.setSubject(`Facture ${invoice.number} – ${invoice.buyer.name}`);
  doc.setProducer('NUMEWEB');
  doc.setCreator('NUMEWEB');
  doc.setCreationDate(created);
  doc.setModificationDate(created);
  doc.setLanguage('fr-FR');

  await doc.attach(Buffer.from(xml, 'utf8'), 'factur-x.xml', {
    mimeType: 'text/xml',
    description: 'Factur-X invoice',
    creationDate: created,
    modificationDate: created,
    afRelationship: AFRelationship.Data,
  });

  const ctx = doc.context;
  const metadata = ctx.stream(
    xmpMetadata({
      title,
      author: invoice.seller.name,
      created,
      profile: 'EN 16931',
    }),
    {
      Type: 'Metadata',
      Subtype: 'XML',
    },
  );
  doc.catalog.set(PDFName.of('Metadata'), ctx.register(metadata));

  const icc = ctx.flateStream(ICC, { N: 3 });
  const outputIntent = ctx.obj({
    Type: 'OutputIntent',
    S: 'GTS_PDFA1',
    OutputConditionIdentifier: PDFString.of('sRGB'),
    Info: PDFString.of('sRGB IEC61966-2.1'),
    DestOutputProfile: ctx.register(icc),
  });
  doc.catalog.set(
    PDFName.of('OutputIntents'),
    ctx.obj([ctx.register(outputIntent)]),
  );

  // Identifiant de document (obligatoire en PDF/A)
  const id = PDFHexString.of(
    crypto
      .createHash('md5')
      .update(`${invoice.seller.siren}/${invoice.number}`)
      .digest('hex'),
  );
  ctx.trailerInfo.ID = ctx.obj([id, id]);

  const pdf = await doc.save({ useObjectStreams: false });
  return { pdf, xml };
}

module.exports = { buildFacturXPdf, checkLogoForPdf };
