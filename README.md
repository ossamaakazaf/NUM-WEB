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
cd frontend && npm run lint && npm run build
```
