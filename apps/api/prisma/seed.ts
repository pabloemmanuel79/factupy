import bcrypt from 'bcryptjs';
import { Prisma, PrismaClient } from '@prisma/client';
import { buildSifenDevConfig } from '../src/sifen/dev-config';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('admin123', 10);

  const company = await prisma.company.upsert({
    where: { ruc: '80000000-0' },
    update: {
      sifenConfigJson: buildSifenDevConfig(),
    },
    create: {
      name: 'Demo Company',
      ruc: '80000000-0',
      sifenConfigJson: buildSifenDevConfig(),
    },
  });

  await prisma.user.upsert({
    where: { email: 'admin@demo.com' },
    update: {
      companyId: company.id,
      passwordHash,
      role: 'ADMIN',
    },
    create: {
      companyId: company.id,
      email: 'admin@demo.com',
      passwordHash,
      role: 'ADMIN',
    },
  });

  const invoicesCount = await prisma.invoice.count({ where: { companyId: company.id } });
  if (invoicesCount === 0) {
    await prisma.invoice.create({
      data: {
        companyId: company.id,
        status: 'ISSUED',
        cdc: 'CDC-DEMO-001',
        customerName: 'Cliente Demo',
        customerDoc: '1234567-8',
        totalAmount: new Prisma.Decimal('150000.00'),
        currency: 'PYG',
        items: {
          create: [
            {
              description: 'Servicio Demo',
              qty: 1,
              unitPrice: new Prisma.Decimal('150000.00'),
              total: new Prisma.Decimal('150000.00'),
            },
          ],
        },
      },
    });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
