# AGENTS

## Stack
- Monorepo pnpm workspaces
- apps/api: Node + Express + TypeScript + Prisma
- apps/web: Next.js + TypeScript
- packages/shared: Zod schemas
- Postgres via docker-compose

## Reglas
- No hardcodear secrets. Usar .env (y mantener .env.example actualizado).
- Toda validación de inputs en API con Zod.
- Logs: no imprimir tokens, passwords ni datos sensibles.
- Cambios deben incluir: lint, build y (si aplica) tests.

## Convenciones
- Rutas API: /health, /auth/*, /invoices/*
- Naming: camelCase en TS, snake_case en DB.
- Commits: feat/fix/chore/docs

## Checklist antes de PR
- pnpm lint
- pnpm build
- pnpm dev (arranca api + web)
- Migraciones aplican sin errores