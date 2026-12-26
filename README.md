![CI](https://github.com/ossamaakazaf/num-web/actions/workflows/ci.yml/badge.svg?branch=main)

# NUMÉWEB

Plateforme de gestion d'activités assistée par IA : des « équipes IA » par pôle
(marketing, commercial, informatique…), une interface de pilotage, des
automatisations et un générateur de sites web par IA.

## Structure

| Dossier     | Contenu                                                                 |
| ----------- | ----------------------------------------------------------------------- |
| `frontend/` | Next.js 15 (App Router), déployé sur Vercel. Route IA `/api/generer-site`. |
| `backend/`  | API Express + PostgreSQL (Supabase) : abonnés, santé.                    |
| `database/` | `schema.sql` à exécuter une fois dans Supabase.                          |

## Facturation électronique (réforme 2026)

| Fonction | Où |
| --- | --- |
| Factures conformes (mentions 2026, SIREN, TVA, numérotation sans trou) | `backend/invoicing/`, page `/factures/nouvelle` |
| Factur-X : PDF/A-3 + XML CII EN 16931, ou XML seul | `GET /api/v1/invoices/:id/facturx.pdf` et `/cii.xml` |
| Plateforme agréée : envoi, statuts du cycle de vie, réception fournisseurs | `backend/einvoicing/`, adaptateur choisi par `EINVOICING_PLATFORM` |
| E-reporting (B2C, international, encaissements) | `/api/v1/ereporting`, page `/factures/e-reporting` |
| Assistant IA Finance (trésorerie, relances, brouillons de factures) | page `/assistant-finance` |

La plateforme `sandbox` simule une plateforme agréée (données en mémoire). Pour une vraie
plateforme, ajouter un adaptateur dans `backend/einvoicing/platforms/` (interface décrite dans
`index.js`).

## Comptes utilisateurs

| Fonction | Où |
| --- | --- |
| Inscription d'une entreprise (SIREN) et de son administrateur | page `/inscription`, `POST /api/v1/auth/register` |
| Connexion, déconnexion, sessions de 30 jours révocables | page `/connexion`, `/api/v1/auth/login` et `/logout` |
| Fiche entreprise (reprise comme vendeur sur les factures), profil, mot de passe | page `/compte` |
| Équipe : invitation par e-mail ou par lien (7 jours, usage unique), retrait d'un membre | page `/compte`, `/api/v1/auth/invitations` |
| Mot de passe oublié : lien par e-mail (1 heure, usage unique) | pages `/mot-de-passe-oublie` et `/reinitialiser` |

- Une entreprise = un compte, identifié par son SIREN. Chaque entreprise ne voit que ses factures
  émises (vendeur), ses factures reçues (acheteur) et son e-reporting ; elle ne peut facturer
  qu'en son propre nom. Les données saisies avant les comptes sont reprises par le SIREN.
- Rôles : `owner` (administrateur : fiche entreprise, équipe) et `member` (collaborateur).
- Mots de passe hachés avec scrypt ; seule l'empreinte SHA-256 des jetons de session est stockée.
  Le jeton vit dans un cookie HttpOnly posé par le serveur Next.js, qui le transmet au backend
  (`Authorization: Bearer`).
- `REGISTRATION_CODE` (backend, facultatif) réserve l'inscription aux personnes qui ont le code.
- Limitation de débit : le serveur Next.js transmet l'adresse du visiteur au backend
  (`X-Client-IP`) ; les essais de mot de passe sont aussi limités par compte.
- E-mails envoyés par Resend (`backend/mail/`) si `RESEND_API_KEY` est renseignée. Sans clé,
  l'administrateur transmet le lien d'invitation lui-même et « mot de passe oublié » est désactivé.
- Site traduit automatiquement dans la langue du navigateur du visiteur (ou celle choisie dans
  le pied de page) : `frontend/components/Traduction.jsx` relève les textes affichés, le backend
  (`backend/translate/`) les traduit une fois avec OpenAI et les garde en base (`translations`).
  Les données des clients (noms, factures…) sont marquées `translate="no"`. Sans
  `OPENAI_API_KEY` côté backend, le site reste en français.
- Messages d'erreur rédigés en phrases (`backend/validation-messages.js`, `frontend/lib/erreurs.js`),
  sans code ni message technique ; ils sont traduits comme le reste du site.
- Abonnements payés en ligne avec Stripe (`backend/billing/`) si `STRIPE_SECRET_KEY` est
  renseignée. Produits, prix (Essentiel, Pro ; mensuel, annuel), TVA 20 %, portail client et
  webhook sont créés automatiquement ; le secret du webhook est gardé en base (`app_settings`).
  L'adresse du webhook est `RENDER_EXTERNAL_URL` (fournie par Render) ou `BACKEND_URL`.

## Mise en production

Dans cet ordre (le nouveau code a besoin des nouvelles tables) :

1. **Supabase** → SQL Editor : exécuter tout `database/schema.sql` (idempotent, ne supprime rien).
2. **Render (backend)** → Environment :
   - ajouter `REGISTRATION_CODE` (recommandé : un code que vous donnez à vos clients ; sans lui,
     n'importe qui peut créer le compte d'une entreprise avec son SIREN) ;
   - ajouter `APP_URL` (ex. `https://numeweb.com`) ;
   - pour les e-mails : `RESEND_API_KEY` et `MAIL_FROM` (domaine vérifié chez Resend) ;
   - pour les abonnements : `STRIPE_SECRET_KEY` (clé secrète Stripe, `sk_test_…` pour essayer) ;
   - pour la traduction automatique du site : `OPENAI_API_KEY` (la même clé que sur Vercel) ;
   - supprimer `INVOICING_API_KEY`.
3. **Vercel (frontend)** → Settings → Environment Variables : supprimer `INVOICING_API_KEY` et
   `NUMEWEB_ACCESS_CODE` ; vérifier `NUMEWEB_API_URL` (adresse du backend).
4. Fusionner la PR dans `main` : Vercel et Render redéploient.
5. Ouvrir `/inscription` et créer le compte de votre entreprise.

## Démarrage local

```bash
cp .env.example .env                 # renseigner DATABASE_URL
cp .env.example frontend/.env.local  # renseigner OPENAI_API_KEY

cd backend && npm ci && npm run dev  # http://localhost:5555
cd frontend && npm ci && npm run dev # http://localhost:3000
```

## Vérifications (identiques à la CI)

```bash
cd backend && npm run lint && npm run fmt && npm test
# tests d'intégration : TEST_DATABASE_URL=postgres://… npm test
cd frontend && npm run lint && npm run build
```
