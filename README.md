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

**Comptes utilisateurs** : chaque entreprise crée son compte sur `/inscription` (raison sociale,
SIREN, e-mail, mot de passe). Elle ne voit que ses factures et son e-reporting, et le vendeur de
ses factures est toujours son SIREN. Les mots de passe sont hachés avec scrypt ; le jeton de
session reste dans un cookie HttpOnly côté Next.js et seule son empreinte est en base
(`backend/auth/`). Le navigateur n'appelle jamais le backend directement : le serveur Next.js
ajoute `INVOICING_API_KEY` et la session à chaque appel.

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
