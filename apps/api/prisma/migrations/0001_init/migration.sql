CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'USER');
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'ISSUED', 'CANCELLED');

CREATE TABLE "companies" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL,
  "ruc" TEXT NOT NULL UNIQUE,
  "sifen_config_json" JSONB,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "users" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL REFERENCES "companies"("id"),
  "email" TEXT NOT NULL UNIQUE,
  "password_hash" TEXT NOT NULL,
  "role" "UserRole" NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "invoices" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL REFERENCES "companies"("id"),
  "status" "InvoiceStatus" NOT NULL,
  "cdc" TEXT,
  "customer_name" TEXT NOT NULL,
  "customer_doc" TEXT NOT NULL,
  "total_amount" NUMERIC(14,2) NOT NULL,
  "currency" TEXT NOT NULL,
  "xml_path" TEXT,
  "pdf_path" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "invoice_items" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "invoice_id" UUID NOT NULL REFERENCES "invoices"("id"),
  "description" TEXT NOT NULL,
  "qty" INTEGER NOT NULL,
  "unit_price" NUMERIC(14,2) NOT NULL,
  "total" NUMERIC(14,2) NOT NULL
);

CREATE TABLE "audit_logs" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL REFERENCES "companies"("id"),
  "type" TEXT NOT NULL,
  "payload_json" JSONB NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX "idx_users_company" ON "users"("company_id");
CREATE INDEX "idx_invoices_company" ON "invoices"("company_id");
CREATE INDEX "idx_invoice_items_invoice" ON "invoice_items"("invoice_id");
CREATE INDEX "idx_audit_logs_company" ON "audit_logs"("company_id");
