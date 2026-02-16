# API - Pruebas Reales XML SIFEN (DEV)

## 1) Preparar entorno

```bash
pnpm install
pnpm db:up
pnpm --filter api prisma:migrate
pnpm seed:sifen-dev
```

## 2) Levantar API + Web

```bash
pnpm dev
```

## 3) Login y generar XML desde endpoint

```bash
curl -i -c cookies.txt -X POST http://localhost:3001/auth/login ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"admin@demo.com\",\"password\":\"admin123\"}"
```

```bash
curl -s -b cookies.txt http://localhost:3001/invoices
```

Toma el `id` de una factura y ejecuta:

```bash
curl -i -b cookies.txt -X POST http://localhost:3001/invoices/<invoiceId>/xml
```

Respuesta esperada: `201` con:

```json
{
  "data": {
    "invoiceId": "<invoiceId>",
    "cdc": "<cdc|null>"
  }
}
```

El XML queda en `apps/api/storage/xml/<cdc-o-invoiceId>.xml`.

## 4) Seed DEV SIFEN

```bash
pnpm seed:sifen-dev
```

Este comando:
- hace upsert de `Demo Company`
- guarda `sifenConfigJson` completo (JSON, no string)
- asegura usuario `admin@demo.com`
- crea una invoice demo si no existe

## 5) Test de integración XML

Con Postgres arriba:

```bash
pnpm --filter api test
```

El test crea company+invoice, llama `POST /invoices/:id/xml`, valida estado `200/201`, y verifica XML no vacío con `<rDE`.
