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
| Équipe : invitation par lien (7 jours, usage unique), retrait d'un membre | page `/compte`, `/api/v1/auth/invitations` |

- Une entreprise = un compte, identifié par son SIREN. Chaque entreprise ne voit que ses factures
  émises (vendeur), ses factures reçues (acheteur) et son e-reporting ; elle ne peut facturer
  qu'en son propre nom. Les données saisies avant les comptes sont reprises par le SIREN.
- Rôles : `owner` (administrateur : fiche entreprise, équipe) et `member` (collaborateur).
- Mots de passe hachés avec scrypt ; seule l'empreinte SHA-256 des jetons de session est stockée.
  Le jeton vit dans un cookie HttpOnly posé par le serveur Next.js, qui le transmet au backend
  (`Authorization: Bearer`).
- `REGISTRATION_CODE` (backend, facultatif) réserve l'inscription aux personnes qui ont le code.
- Pas encore d'e-mails : le lien d'invitation est à transmettre par l'administrateur, et il n'y a
  pas de réinitialisation de mot de passe par e-mail.

Mise à jour d'une base existante : réexécuter `database/schema.sql` (idempotent).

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
