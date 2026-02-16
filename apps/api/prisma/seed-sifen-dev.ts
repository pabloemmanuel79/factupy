import bcrypt from 'bcryptjs';
import { Prisma, PrismaClient } from '@prisma/client';
import { buildSifenDevConfig } from '../src/sifen/dev-config';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('admin123', 10);

  const company = await prisma.company.upsert({
    where: { ruc: '80000000-0' },
    update: {
      name: 'Demo Company',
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

  const existingInvoice = await prisma.invoice.findFirst({
    where: { companyId: company.id },
    orderBy: { createdAt: 'desc' },
  });

  const invoice =
    existingInvoice ??
    (await prisma.invoice.create({
      data: {
        companyId: company.id,
        status: 'DRAFT',
        customerName: 'Cliente Demo',
        customerDoc: '1234567',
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
    }));

  console.log('SIFEN DEV seed listo');
  console.log(`Company ID: ${company.id}`);
  console.log(`Invoice ID: ${invoice.id}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
