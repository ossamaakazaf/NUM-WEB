// Logos des entreprises : contrôle du fichier, enregistrement et lecture.
//
// Un logo est rangé sous l'empreinte SHA-256 de son contenu. L'entreprise pointe
// vers son logo actuel ; chaque facture garde l'empreinte du logo qu'elle avait
// à son émission, ce qui la rend identique à chaque téléchargement.

const crypto = require('crypto');

const LOGO_MAX_BYTES = 500 * 1024;

// Formats acceptés (ceux que l'on peut intégrer dans un PDF/A) : PNG et JPEG
function detectImageType(buf) {
  if (
    buf.length > 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  )
    return 'image/png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)
    return 'image/jpeg';
  return null;
}

// Décode « data:image/png;base64,… » ou du base64 brut
function decodeImage(data) {
  const base64 = String(data || '').replace(/^data:[^,]*,/, '');
  if (!/^[A-Za-z0-9+/=\s]+$/.test(base64)) return null;
  return Buffer.from(base64, 'base64');
}

async function saveLogo(db, buf, mime) {
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  await db.query(
    `insert into logos(hash, mime, content) values ($1, $2, $3)
     on conflict (hash) do nothing`,
    [hash, mime, buf],
  );
  return hash;
}

async function loadLogo(db, hash) {
  if (!hash) return null;
  const r = await db.query('select mime, content from logos where hash = $1', [
    hash,
  ]);
  return r.rows[0] || null;
}

module.exports = {
  LOGO_MAX_BYTES,
  detectImageType,
  decodeImage,
  saveLogo,
  loadLogo,
};
