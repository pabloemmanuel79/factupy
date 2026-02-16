import path from 'path';
import fs from 'fs/promises';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { Prisma, PrismaClient } from '@prisma/client';
import type { Express } from 'express';
import { buildSifenDevConfig } from '../sifen/dev-config';

process.env.NODE_ENV = 'test';
process.env.PORT = process.env.PORT ?? '3001';
process.env.DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgresql://postgres:postgres@localhost:5432/facturacion?schema=public';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'dev_secret_change_me';
process.env.CORS_ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:3000';
process.env.XML_OUTPUT_DIR = process.env.XML_OUTPUT_DIR ?? './storage/xml';
process.env.EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY ?? 'test-key';

const prisma = new PrismaClient();

describe('POST /invoices/:id/xml', () => {
  let app: Express;

  beforeAll(async () => {
    const api = await import('../index');
    app = api.app;
  });

  it('genera XML SIFEN y persiste xmlPath', async () => {
    const company = await prisma.company.create({
      data: {
        name: `IT Company ${Date.now()}`,
        ruc: `9${Date.now()}-0`,
        sifenConfigJson: buildSifenDevConfig(),
      },
    });

    const user = await prisma.user.create({
      data: {
        companyId: company.id,
        email: `xml-test-${Date.now()}@demo.com`,
        passwordHash: 'not-used-in-this-test',
        role: 'ADMIN',
      },
    });

    const invoice = await prisma.invoice.create({
      data: {
        companyId: company.id,
        status: 'DRAFT',
        customerName: 'Cliente Test',
        customerDoc: '1234567',
        totalAmount: new Prisma.Decimal('150000.00'),
        currency: 'PYG',
        items: {
          create: [
            {
              description: 'Servicio Test',
              qty: 1,
              unitPrice: new Prisma.Decimal('150000.00'),
              total: new Prisma.Decimal('150000.00'),
            },
          ],
        },
      },
    });

    const token = jwt.sign(
      { sub: user.id, companyId: company.id, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: '1h' },
    );

    const response = await request(app)
      .post(`/invoices/${invoice.id}/xml`)
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect([200, 201]).toContain(response.status);
    expect(response.body?.data?.invoiceId).toBe(invoice.id);
    expect(response.body?.data).toHaveProperty('cdc');

    const persisted = await prisma.invoice.findUnique({ where: { id: invoice.id } });
    expect(persisted?.xmlPath).toBeTruthy();

    const xmlFullPath = path.resolve(process.cwd(), persisted!.xmlPath!);
    const xml = await fs.readFile(xmlFullPath, 'utf8');
    expect(xml.length).toBeGreaterThan(0);
    expect(xml).toContain('<rDE');
  });
});
