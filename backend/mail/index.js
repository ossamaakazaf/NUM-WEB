// Envoi d'e-mails transactionnels (invitations, réinitialisation de mot de passe).
//
// Service utilisé : Resend (https://resend.com), appelé en HTTP sans dépendance.
// Variables : RESEND_API_KEY, MAIL_FROM (ex. « NUMÉWEB <no-reply@numeweb.com> »,
// domaine vérifié chez Resend) et APP_URL (adresse publique du site, pour les liens).
// Sans RESEND_API_KEY, aucun e-mail n'est envoyé : les invitations restent
// transmises à la main et le « mot de passe oublié » est indisponible.
//
// Pour changer de service, il suffit de fournir un autre objet { enabled, send }.

function appUrl() {
  return (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

function createResendMailer({ apiKey, from, fetchImpl = globalThis.fetch }) {
  return {
    enabled: true,
    async send({ to, subject, text, html }) {
      const res = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to: [to], subject, text, html }),
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        throw new Error(
          `Envoi d’e-mail refusé (${res.status}) ${detail}`.trim(),
        );
      }
      const data = await Promise.resolve()
        .then(() => res.json())
        .catch(() => ({}));
      return { id: data.id };
    },
  };
}

const disabledMailer = {
  enabled: false,
  async send() {
    throw new Error('Envoi d’e-mails non configuré (RESEND_API_KEY)');
  },
};

function createMailerFromEnv() {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) return disabledMailer;
  return createResendMailer({
    apiKey,
    from: (process.env.MAIL_FROM || 'NUMÉWEB <onboarding@resend.dev>').trim(),
  });
}

// Ligne affichée au démarrage du serveur, pour vérifier la configuration
// sans jamais afficher la clé.
function mailStatus() {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) return 'désactivés (RESEND_API_KEY absente)';
  const from = (
    process.env.MAIL_FROM || 'NUMÉWEB <onboarding@resend.dev>'
  ).trim();
  const forme = apiKey.startsWith('re_')
    ? ''
    : ' — attention : la clé ne commence pas par « re_ »';
  return `activés (Resend, expéditeur ${from}, lien ${appUrl()})${forme}`;
}

// ===== Modèles

const escapeHtml = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  );

function layout(title, paragraphs, button) {
  const text = [
    ...paragraphs,
    `${button.label} : ${button.url}`,
    '—\nNUMÉWEB',
  ].join('\n\n');
  const html = `<!doctype html><html lang="fr"><body style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.6;max-width:560px;margin:0 auto;padding:24px">
<h1 style="font-size:20px">${escapeHtml(title)}</h1>
${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n')}
<p><a href="${escapeHtml(button.url)}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold">${escapeHtml(button.label)}</a></p>
<p style="color:#64748b;font-size:13px">Si le bouton ne fonctionne pas, copiez ce lien :<br>${escapeHtml(button.url)}</p>
<p style="color:#64748b;font-size:13px">— NUMÉWEB</p>
</body></html>`;
  return { text, html };
}

function invitationEmail({ organizationName, inviterName, url, days }) {
  const subject = `${inviterName} vous invite à rejoindre ${organizationName} sur NUMÉWEB`;
  return {
    subject,
    ...layout(
      `Rejoignez ${organizationName}`,
      [
        `${inviterName} vous invite à rejoindre l’espace de gestion de ${organizationName} sur NUMÉWEB (factures, e-reporting, assistant Finance).`,
        `Ce lien est valable ${days} jours et ne peut servir qu’une fois.`,
      ],
      { label: 'Créer mon accès', url },
    ),
  };
}

function passwordResetEmail({ name, url, minutes }) {
  return {
    subject: 'Réinitialisation de votre mot de passe NUMÉWEB',
    ...layout(
      'Réinitialiser votre mot de passe',
      [
        `Bonjour ${name},`,
        `Une réinitialisation du mot de passe de votre compte NUMÉWEB a été demandée. Le lien ci-dessous est valable ${minutes} minutes.`,
        'Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail : votre mot de passe reste inchangé.',
      ],
      { label: 'Choisir un nouveau mot de passe', url },
    ),
  };
}

module.exports = {
  appUrl,
  createResendMailer,
  createMailerFromEnv,
  mailStatus,
  disabledMailer,
  invitationEmail,
  passwordResetEmail,
};
