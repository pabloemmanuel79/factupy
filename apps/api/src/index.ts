import express from 'express';
import path from 'path';
import { promises as fs } from 'fs';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from './env';
import { prisma } from './db';
import { auth } from './middleware/auth';
import { buildDEXML, CompanyConfigSchema } from './sifen/xmlgen';

const app = express();

app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`${req.method} ${req.url} ${res.statusCode} ${duration}ms`);
  });
  next();
});

app.get('/health', (req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const invoiceItemInputSchema = z.object({
  description: z.string().min(1),
  qty: z.coerce.number().int().positive(),
  unitPrice: z.coerce.number().positive(),
});

const invoiceIdSchema = z.object({
  id: z.string().uuid(),
});

const invoiceCreateSchema = z.object({
  customerName: z.string().min(1),
  customerDoc: z.string().min(1),
  currency: z.string().min(1),
  item: invoiceItemInputSchema,
});

const invoiceUpdateSchema = invoiceCreateSchema;

function toMoney(value: number) {
  return value.toFixed(2);
}

app.post('/auth/login', async (req, res) => {
  const body = loginSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: body.email } });
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const ok = await bcrypt.compare(body.password, user.passwordHash);
  if (!ok) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign(
    { sub: user.id, companyId: user.companyId, role: user.role },
    env.JWT_SECRET,
    { expiresIn: '7d' },
  );

  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return res.json({ ok: true });
});

app.get('/invoices', auth, async (req, res) => {
  const invoices = await prisma.invoice.findMany({
    where: { companyId: req.user!.companyId },
    orderBy: { createdAt: 'desc' },
  });

  const data = invoices.map((i) => ({
    id: i.id,
    status: i.status,
    cdc: i.cdc,
    customerName: i.customerName,
    customerDoc: i.customerDoc,
    totalAmount: i.totalAmount.toString(),
    currency: i.currency,
    xmlPath: i.xmlPath,
    pdfPath: i.pdfPath,
    createdAt: i.createdAt.toISOString(),
  }));

  return res.json({ data });
});

app.get('/invoices/:id', auth, async (req, res) => {
  const params = invoiceIdSchema.parse(req.params);
  const invoice = await prisma.invoice.findFirst({
    where: { id: params.id, companyId: req.user!.companyId },
    include: { items: true },
  });

  if (!invoice) {
    return res.status(404).json({ error: 'Not found' });
  }

  const data = {
    id: invoice.id,
    status: invoice.status,
    cdc: invoice.cdc,
    customerName: invoice.customerName,
    customerDoc: invoice.customerDoc,
    totalAmount: invoice.totalAmount.toString(),
    currency: invoice.currency,
    xmlPath: invoice.xmlPath,
    pdfPath: invoice.pdfPath,
    createdAt: invoice.createdAt.toISOString(),
    items: invoice.items.map((item) => ({
      id: item.id,
      description: item.description,
      qty: item.qty,
      unitPrice: item.unitPrice.toString(),
      total: item.total.toString(),
    })),
  };

  return res.json({ data });
});

app.post('/invoices', auth, async (req, res) => {
  const body = invoiceCreateSchema.parse(req.body);
  const itemTotal = toMoney(body.item.qty * body.item.unitPrice);

  const invoice = await prisma.invoice.create({
    data: {
      companyId: req.user!.companyId,
      status: 'DRAFT',
      customerName: body.customerName,
      customerDoc: body.customerDoc,
      totalAmount: toMoney(body.item.qty * body.item.unitPrice),
      currency: body.currency,
      items: {
        create: [
          {
            description: body.item.description,
            qty: body.item.qty,
            unitPrice: toMoney(body.item.unitPrice),
            total: itemTotal,
          },
        ],
      },
    },
    include: { items: true },
  });

  return res.status(201).json({
    data: {
      id: invoice.id,
      status: invoice.status,
      cdc: invoice.cdc,
      customerName: invoice.customerName,
      customerDoc: invoice.customerDoc,
      totalAmount: invoice.totalAmount.toString(),
      currency: invoice.currency,
      xmlPath: invoice.xmlPath,
      pdfPath: invoice.pdfPath,
      createdAt: invoice.createdAt.toISOString(),
      items: invoice.items.map((item) => ({
        id: item.id,
        description: item.description,
        qty: item.qty,
        unitPrice: item.unitPrice.toString(),
        total: item.total.toString(),
      })),
    },
  });
});

app.put('/invoices/:id', auth, async (req, res) => {
  const params = invoiceIdSchema.parse(req.params);
  const body = invoiceUpdateSchema.parse(req.body);

  const existing = await prisma.invoice.findFirst({
    where: { id: params.id, companyId: req.user!.companyId },
  });

  if (!existing) {
    return res.status(404).json({ error: 'Not found' });
  }

  const itemTotal = toMoney(body.item.qty * body.item.unitPrice);

  const invoice = await prisma.$transaction(async (tx) => {
    await tx.invoiceItem.deleteMany({ where: { invoiceId: existing.id } });
    return tx.invoice.update({
      where: { id: existing.id },
      data: {
        customerName: body.customerName,
        customerDoc: body.customerDoc,
        totalAmount: toMoney(body.item.qty * body.item.unitPrice),
        currency: body.currency,
        items: {
          create: [
            {
              description: body.item.description,
              qty: body.item.qty,
              unitPrice: toMoney(body.item.unitPrice),
              total: itemTotal,
            },
          ],
        },
      },
      include: { items: true },
    });
  });

  return res.json({
    data: {
      id: invoice.id,
      status: invoice.status,
      cdc: invoice.cdc,
      customerName: invoice.customerName,
      customerDoc: invoice.customerDoc,
      totalAmount: invoice.totalAmount.toString(),
      currency: invoice.currency,
      xmlPath: invoice.xmlPath,
      pdfPath: invoice.pdfPath,
      createdAt: invoice.createdAt.toISOString(),
      items: invoice.items.map((item) => ({
        id: item.id,
        description: item.description,
        qty: item.qty,
        unitPrice: item.unitPrice.toString(),
        total: item.total.toString(),
      })),
    },
  });
});

app.delete('/invoices/:id', auth, async (req, res) => {
  const params = invoiceIdSchema.parse(req.params);
  const existing = await prisma.invoice.findFirst({
    where: { id: params.id, companyId: req.user!.companyId },
  });

  if (!existing) {
    return res.status(404).json({ error: 'Not found' });
  }

  await prisma.$transaction(async (tx) => {
    await tx.invoiceItem.deleteMany({ where: { invoiceId: existing.id } });
    await tx.invoice.delete({ where: { id: existing.id } });
  });

  return res.status(204).send();
});

app.post('/invoices/:id/xml', auth, async (req, res) => {
  const params = invoiceIdSchema.parse(req.params);

  const invoice = await prisma.invoice.findFirst({
    where: { id: params.id, companyId: req.user!.companyId },
    include: { items: true, company: true },
  });

  console.log('SIFEN CONFIG RAW:', invoice?.company?.sifenConfigJson);
  console.log(
    'SIFEN CONFIG JSON:',
    JSON.stringify(invoice?.company?.sifenConfigJson, null, 2),
  );
  console.log(
    'INVOICE BASIC:',
    invoice
      ? {
          invoiceId: invoice.id,
          companyId: invoice.companyId,
          customerDoc: invoice.customerDoc,
          currency: invoice.currency,
          itemsCount: invoice.items?.length,
        }
      : null,
  );

  if (!invoice) {
    return res.status(404).json({ error: 'Not found' });
  }

  if (!invoice.company?.sifenConfigJson) {
    return res.status(400).json({ error: 'Missing SIFEN config' });
  }

  try {
    CompanyConfigSchema.parse(invoice.company.sifenConfigJson);
  } catch (err) {
    return res.status(400).json({ error: 'Invalid SIFEN config' });
  }

  let xml: string;
  let cdc: string | undefined;
  try {
    const result = await buildDEXML(invoice.company.sifenConfigJson, invoice);
    xml = result.xml;
    cdc = result.cdc;
  } catch (err) {
    console.error('XML generation failed (FULL):', err);
    const isDev = process.env.NODE_ENV !== 'production';
    const message = err instanceof Error ? err.message : 'Unknown error';
    const stack = err instanceof Error ? err.stack : undefined;
    if (isDev) {
      return res.status(400).json({ error: 'XML generation failed', detail: message, stack });
    }
    return res.status(400).json({ error: 'XML generation failed' });
  }

  const outputDir = path.resolve(process.cwd(), env.XML_OUTPUT_DIR);
  await fs.mkdir(outputDir, { recursive: true });
  const fileName = `${cdc ?? invoice.id}.xml`;
  const filePath = path.join(outputDir, fileName);
  await fs.writeFile(filePath, xml, 'utf8');

  const xmlPath = path.join(env.XML_OUTPUT_DIR, fileName);
  if (process.env.NODE_ENV !== 'production') {
    console.log('XML generated at:', filePath);
  }

  await prisma.invoice.update({
    where: { id: invoice.id },
    data: {
      xmlPath,
      cdc: cdc ?? null,
    },
  });

  return res.status(201).json({
    data: {
      invoiceId: invoice.id,
      cdc: cdc ?? null,
    },
  });
});

// ==================== WhatsApp Endpoints ====================

import { whatsappService } from './services/whatsapp.service';

/**
 * POST /whatsapp/connect
 * Crea instancia de WhatsApp y obtiene QR para escanear
 */
app.post('/whatsapp/connect', auth, async (_req, res) => {
  try {
    const result = await whatsappService.createInstance();
    const qrCode = await whatsappService.getQRCode();

    return res.json({
      message: 'Instance created. Please scan the QR code.',
      qrCode,
      instance: result.instance,
    });
  } catch (error) {
    console.error('Error connecting WhatsApp:', error);
    return res.status(500).json({ error: 'Failed to connect WhatsApp' });
  }
});

/**
 * GET /whatsapp/status
 * Obtiene el estado de conexión de WhatsApp
 */
app.get('/whatsapp/status', auth, async (_req, res) => {
  try {
    const status = await whatsappService.getInstanceStatus();
    return res.json({ status });
  } catch (error) {
    console.error('Error getting WhatsApp status:', error);
    return res.status(500).json({ error: 'Failed to get status' });
  }
});

/**
 * POST /whatsapp/send-invoice/:id
 * Genera PDF de la factura y lo envía por WhatsApp (Evolution API)
 * Usa KuDE oficial si hay XML SIFEN, sino PDF simple
 */
app.post('/whatsapp/send-invoice/:id', auth, async (req, res) => {
  try {
    const params = invoiceIdSchema.parse(req.params);
    const { phoneNumber } = z.object({ phoneNumber: z.string().min(1) }).parse(req.body);

    // Buscar factura con empresa e items
    const invoice = await prisma.invoice.findFirst({
      where: { id: params.id, companyId: req.user!.companyId },
      include: { items: true, company: true },
    });

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    // Si tiene XML SIFEN, leer el contenido para generar KuDE oficial
    let xmlContent: string | undefined;
    if (invoice.xmlPath) {
      try {
        const xmlFullPath = path.resolve(process.cwd(), invoice.xmlPath);
        xmlContent = await fs.readFile(xmlFullPath, 'utf8');
        console.log(`📄 XML SIFEN encontrado, generando KuDE oficial`);
      } catch (error) {
        console.warn(`⚠️  No se pudo leer XML de ${invoice.xmlPath}, usando PDF simple`);
      }
    }

    // Generar PDF (KuDE oficial si hay XML, sino PDF simple)
    const pdfPath = await pdfSifenService.generateInvoicePDF({
      ...invoice,
      items: invoice.items,
      companyName: invoice.company.name,
      companyRUC: invoice.company.ruc,
      companyAddress: undefined,
      companyPhone: undefined,
      xmlContent,
      cdc: invoice.cdc,
    });

    // Convertir a base64
    const pdfBase64 = await pdfSifenService.pdfToBase64(pdfPath);

    // Enviar por WhatsApp
    const sent = await whatsappService.sendPDF({
      number: phoneNumber,
      caption: `Factura ${invoice.id}\nCliente: ${invoice.customerName}\nTotal: ${invoice.currency} ${invoice.totalAmount}${invoice.cdc ? `\nCDC: ${invoice.cdc}` : ''}`,
      mediaBase64: pdfBase64,
      fileName: `factura_${invoice.id}.pdf`,
      mimeType: 'application/pdf',
    });

    if (!sent) {
      return res.status(500).json({ error: 'Failed to send WhatsApp message' });
    }

    // Actualizar invoice con pdfPath
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { pdfPath },
    });

    return res.json({
      message: 'Invoice sent via WhatsApp',
      pdfPath,
      phoneNumber,
      pdfType: xmlContent ? 'kude-oficial' : 'simple',
      cdc: invoice.cdc || null,
    });
  } catch (error) {
    console.error('Error sending invoice via WhatsApp:', error);
    return res.status(500).json({ error: 'Failed to send invoice' });
  }
});

/**
 * POST /webhooks/whatsapp
 * Webhook para recibir mensajes de WhatsApp
 */
app.post('/webhooks/whatsapp', async (req, res) => {
  try {
    console.log('WhatsApp webhook received:', JSON.stringify(req.body, null, 2));

    const event = req.body.event;
    const data = req.body.data;

    // Procesar mensajes entrantes
    if (event === 'messages.upsert') {
      const message = data?.messages?.[0];
      if (message && message.key?.fromMe === false) {
        const from = message.key.remoteJid;
        const text = message.message?.conversation || message.message?.extendedTextMessage?.text;

        console.log(`Message from ${from}: ${text}`);

        // TODO: Implementar parser de comandos aquí
        // Ejemplo: "factura Juan Perez, 500000, cemento"
      }
    }

    return res.json({ received: true });
  } catch (error) {
    console.error('Error processing webhook:', error);
    return res.status(500).json({ error: 'Failed to process webhook' });
  }
});

/**
 * POST /whatsapp/logout
 * Desconecta la instancia de WhatsApp
 */
app.post('/whatsapp/logout', auth, async (_req, res) => {
  try {
    await whatsappService.logout();
    return res.json({ message: 'WhatsApp logged out' });
  } catch (error) {
    console.error('Error logging out WhatsApp:', error);
    return res.status(500).json({ error: 'Failed to logout' });
  }
});

// ==================== WhatsApp Baileys (Alternativa Directa) ====================

import { whatsappBaileysService } from './services/whatsapp-baileys.service';
import { pdfSifenService } from './services/pdf-sifen.service';

/**
 * POST /whatsapp-baileys/connect
 * Conecta WhatsApp usando Baileys (sin Evolution API)
 */
app.post('/whatsapp-baileys/connect', auth, async (_req, res) => {
  try {
    await whatsappBaileysService.connect();
    return res.json({
      message: 'WhatsApp Baileys conectando. Revisa la consola para el QR code.',
      status: whatsappBaileysService.isWhatsAppConnected() ? 'connected' : 'connecting',
    });
  } catch (error) {
    console.error('Error conectando WhatsApp Baileys:', error);
    return res.status(500).json({ error: 'Failed to connect WhatsApp' });
  }
});

/**
 * GET /whatsapp-baileys/status
 * Verifica el estado de conexión de Baileys
 */
app.get('/whatsapp-baileys/status', auth, async (_req, res) => {
  const isConnected = whatsappBaileysService.isWhatsAppConnected();
  return res.json({
    status: isConnected ? 'connected' : 'disconnected',
    isConnected,
  });
});

/**
 * GET /whatsapp-baileys/qr
 * Muestra el QR code en el navegador
 */
app.get('/whatsapp-baileys/qr', async (_req, res) => {
  const qrImage = await whatsappBaileysService.getQRCodeImage();

  if (!qrImage) {
    return res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>WhatsApp QR</title>
        <meta http-equiv="refresh" content="5">
        <style>
          body {
            font-family: Arial, sans-serif;
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            margin: 0;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          }
          .container {
            background: white;
            padding: 40px;
            border-radius: 20px;
            box-shadow: 0 10px 40px rgba(0,0,0,0.3);
            text-align: center;
          }
          h1 { color: #333; margin-bottom: 20px; }
          .status { color: #25D366; font-weight: bold; font-size: 20px; }
        </style>
      </head>
      <body>
        <div class="container">
          <h1>📱 WhatsApp - FactuPy</h1>
          <p class="status">✅ Ya estás conectado!</p>
          <p>O esperando QR code...</p>
        </div>
      </body>
      </html>
    `);
  }

  return res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>WhatsApp QR - FactuPy</title>
      <meta http-equiv="refresh" content="30">
      <style>
        body {
          font-family: Arial, sans-serif;
          display: flex;
          justify-content: center;
          align-items: center;
          min-height: 100vh;
          margin: 0;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        }
        .container {
          background: white;
          padding: 40px;
          border-radius: 20px;
          box-shadow: 0 10px 40px rgba(0,0,0,0.3);
          text-align: center;
          max-width: 500px;
        }
        h1 { color: #333; margin-bottom: 10px; }
        .subtitle { color: #666; margin-bottom: 30px; }
        .qr-container {
          background: #f5f5f5;
          padding: 20px;
          border-radius: 10px;
          margin: 20px 0;
        }
        img { max-width: 300px; width: 100%; height: auto; }
        .instructions {
          background: #e8f5e9;
          padding: 20px;
          border-radius: 10px;
          margin-top: 20px;
          text-align: left;
        }
        .instructions h3 { color: #2e7d32; margin-top: 0; }
        .instructions ol { color: #333; padding-left: 20px; }
        .instructions li { margin: 10px 0; }
        .footer { margin-top: 20px; color: #999; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>📱 Conectar WhatsApp</h1>
        <p class="subtitle">FactuPy - Sistema de Facturación Electrónica</p>
        <div class="qr-container">
          <img src="${qrImage}" alt="QR Code WhatsApp" />
        </div>
        <div class="instructions">
          <h3>📋 Instrucciones:</h3>
          <ol>
            <li>Abre <strong>WhatsApp</strong> en tu teléfono</li>
            <li>Ve a <strong>Menú</strong> → <strong>Dispositivos vinculados</strong></li>
            <li>Toca <strong>Vincular un dispositivo</strong></li>
            <li>Escanea este código QR</li>
          </ol>
        </div>
        <p class="footer">⏱️ La página se actualiza automáticamente cada 30 segundos</p>
      </div>
    </body>
    </html>
  `);
});

/**
 * POST /whatsapp-baileys/send-invoice/:id
 * Envía factura por WhatsApp usando Baileys
 * Usa KuDE oficial si hay XML SIFEN, sino PDF simple
 */
app.post('/whatsapp-baileys/send-invoice/:id', auth, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const params = invoiceIdSchema.parse(req.params);
    const { phoneNumber } = z.object({ phoneNumber: z.string().min(1) }).parse(req.body);

    // Buscar factura
    const invoice = await prisma.invoice.findFirst({
      where: { id: params.id, companyId: req.user.companyId },
      include: { items: true, company: true },
    });

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    // Si tiene XML SIFEN, leer el contenido para generar KuDE oficial
    let xmlContent: string | undefined;
    if (invoice.xmlPath) {
      try {
        const xmlFullPath = path.resolve(process.cwd(), invoice.xmlPath);
        xmlContent = await fs.readFile(xmlFullPath, 'utf8');
        console.log(`📄 XML SIFEN encontrado, generando KuDE oficial`);
      } catch (error) {
        console.warn(`⚠️  No se pudo leer XML de ${invoice.xmlPath}, usando PDF simple`);
      }
    }

    // Generar PDF (KuDE oficial si hay XML, sino PDF simple)
    const pdfPath = await pdfSifenService.generateInvoicePDF({
      ...invoice,
      items: invoice.items,
      companyName: invoice.company.name,
      companyRUC: invoice.company.ruc,
      companyAddress: undefined,
      companyPhone: undefined,
      xmlContent, // Si existe, usa KuDE oficial
      cdc: invoice.cdc,
    });

    // Convertir a base64
    const pdfBase64 = await pdfSifenService.pdfToBase64(pdfPath);

    // Enviar por WhatsApp usando Baileys
    const sent = await whatsappBaileysService.sendPDF({
      number: phoneNumber,
      caption: `Factura ${invoice.id.substring(0, 8)}\nCliente: ${invoice.customerName}\nTotal: ${invoice.currency} ${invoice.totalAmount}${invoice.cdc ? `\nCDC: ${invoice.cdc}` : ''}`,
      mediaBase64: pdfBase64,
      fileName: `factura_${invoice.id.substring(0, 8)}.pdf`,
      mimeType: 'application/pdf',
    });

    if (!sent) {
      return res.status(500).json({ error: 'Failed to send WhatsApp message' });
    }

    // Actualizar invoice
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { pdfPath },
    });

    return res.json({
      message: 'Invoice sent via WhatsApp (Baileys)',
      pdfPath,
      phoneNumber,
      method: 'baileys',
      pdfType: xmlContent ? 'kude-oficial' : 'simple',
      cdc: invoice.cdc || null,
    });
  } catch (error) {
    console.error('Error sending invoice via Baileys:', error);
    return res.status(500).json({ error: 'Failed to send invoice' });
  }
});

/**
 * POST /whatsapp-baileys/disconnect
 * Desconecta WhatsApp Baileys
 */
app.post('/whatsapp-baileys/disconnect', auth, async (_req, res) => {
  try {
    await whatsappBaileysService.disconnect();
    return res.json({ message: 'WhatsApp Baileys disconnected' });
  } catch (error) {
    console.error('Error disconnecting Baileys:', error);
    return res.status(500).json({ error: 'Failed to disconnect' });
  }
});

// ==================== SIFEN Configuration ====================

/**
 * GET /company/sifen-config
 * Obtiene la configuración SIFEN de la empresa del usuario
 */
app.get('/company/sifen-config', auth, async (req, res) => {
  try {
    const company = await prisma.company.findUnique({
      where: { id: req.user!.companyId },
      select: { sifenConfigJson: true, name: true, ruc: true },
    });

    if (!company) {
      return res.status(404).json({ error: 'Company not found' });
    }

    return res.json({
      company: {
        name: company.name,
        ruc: company.ruc,
      },
      sifenConfig: company.sifenConfigJson,
      hasConfig: !!company.sifenConfigJson,
    });
  } catch (error) {
    console.error('Error getting SIFEN config:', error);
    return res.status(500).json({ error: 'Failed to get SIFEN config' });
  }
});

/**
 * PUT /company/sifen-config
 * Actualiza la configuración SIFEN de la empresa
 */
app.put('/company/sifen-config', auth, async (req, res) => {
  try {
    const { sifenConfig } = z
      .object({
        sifenConfig: z.record(z.any()),
      })
      .parse(req.body);

    // Validar configuración SIFEN
    try {
      CompanyConfigSchema.parse(sifenConfig);
    } catch (validationError) {
      return res.status(400).json({
        error: 'Invalid SIFEN configuration',
        details: validationError,
      });
    }

    const company = await prisma.company.update({
      where: { id: req.user!.companyId },
      data: { sifenConfigJson: sifenConfig as Prisma.InputJsonValue },
      select: { id: true, name: true, ruc: true },
    });

    return res.json({
      message: 'SIFEN configuration updated successfully',
      company,
    });
  } catch (error) {
    console.error('Error updating SIFEN config:', error);
    return res.status(500).json({ error: 'Failed to update SIFEN config' });
  }
});

// ==================== Server ====================

export { app };

if (process.env.NODE_ENV !== 'test') {
  app.listen(env.PORT, () => {
    console.log(`API listening on http://localhost:${env.PORT}`);

    // Auto-conectar WhatsApp Baileys al iniciar (opcional)
    console.log('\n🤖 Iniciando WhatsApp Baileys...');
    whatsappBaileysService.connect().catch((err) => {
      console.error('Error auto-conectando Baileys:', err);
    });
  });
}
