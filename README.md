# Facturacion Monorepo

Monorepo con pnpm workspaces:
- apps/api: Node.js + Express + TypeScript
- apps/web: Next.js + TypeScript
- packages/shared: schemas compartidos con Zod
- infra/docker-compose.yml: Postgres

## Requisitos
- Node.js 18+
- pnpm
- Docker

## Inicio rapido
1. Instalar dependencias:
   pnpm install
2. Configurar variables:
   - Copiar apps/api/.env.example a apps/api/.env
   - Copiar apps/web/.env.example a apps/web/.env
3. Levantar base de datos:
   pnpm db:up
4. Migraciones y seed:
   pnpm --filter api prisma:migrate
   pnpm --filter api db:seed
5. Levantar todo:
   pnpm dev

## Endpoints API
- GET /health
- POST /auth/login
- GET /invoices
- GET /invoices/:id

## Credenciales demo
- email: admin@demo.com
- password: admin123
