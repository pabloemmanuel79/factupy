import fs from 'fs';
import path from 'path';
import { env } from '../env';
import type { Invoice, InvoiceItem } from '@prisma/client';
// @ts-ignore - Librería no tiene tipos TypeScript
import qrgen from 'facturacionelectronicapy-qrgen';
// @ts-ignore - Librería no tiene tipos TypeScript
import kude from 'facturacionelectronicapy-kude';

interface PDFInvoiceData extends Invoice {
  items: InvoiceItem[];
  companyName: string;
  companyRUC: string;
  companyAddress?: string;
  companyPhone?: string;
  xmlContent?: string; // XML SIFEN para generar KuDE oficial
  cdc?: string | null; // CDC del documento
}

class PDFSifenService {
  private outputDir: string;

  constructor() {
    this.outputDir = env.PDF_OUTPUT_DIR;
    this.ensureDirectoryExists();
  }

  private ensureDirectoryExists(): void {
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }
  }

  /**
   * Genera el QR Code oficial SIFEN
   */
  async generateQRCode(cdc: string): Promise<string> {
    try {
      // Generar QR code usando la librería oficial
      const qrData = await qrgen.generateQR({
        cdc,
        version: 150,
      });

      return qrData; // Retorna imagen base64 o URL
    } catch (error) {
      console.error('Error generando QR code:', error);
      throw error;
    }
  }

  /**
   * Genera el KuDE oficial (PDF) usando la librería SIFEN
   */
  async generateKuDE(xmlContent: string, invoiceId: string): Promise<string> {
    try {
      const fileName = `kude_${invoiceId}_${Date.now()}.pdf`;
      const filePath = path.join(this.outputDir, fileName);

      // Generar KuDE usando la librería oficial
      const pdfBuffer = await kude.generateKUDE({
        xml: xmlContent,
        format: 'pdf',
        // Opciones adicionales según la librería
        options: {
          logo: null, // Path al logo de la empresa (opcional)
          template: 'default', // Template por defecto
        },
      });

      // Guardar PDF
      fs.writeFileSync(filePath, pdfBuffer);

      console.log(`KuDE oficial generado: ${filePath}`);
      return filePath;
    } catch (error) {
      console.error('Error generando KuDE:', error);
      throw error;
    }
  }

  /**
   * Genera PDF simple (sin XML SIFEN)
   * Fallback cuando no hay XML disponible
   */
  async generateSimplePDF(invoice: PDFInvoiceData): Promise<string> {
    const fileName = `factura_${invoice.id}_${Date.now()}.pdf`;
    const filePath = path.join(this.outputDir, fileName);

    // Usar pdfkit como fallback simple
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 50, left: 50, right: 50 },
    });

    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    // Header simple
    doc
      .fontSize(20)
      .font('Helvetica-Bold')
      .text('FACTURA SIMPLE', { align: 'center' });

    doc.fontSize(12).font('Helvetica').moveDown();
    doc.text(`Empresa: ${invoice.companyName}`);
    doc.text(`RUC: ${invoice.companyRUC}`);
    doc.moveDown();
    doc.text(`Cliente: ${invoice.customerName}`);
    doc.text(`Doc: ${invoice.customerDoc}`);
    doc.text(`Moneda: ${invoice.currency}`);
    doc.text(`Total: ${invoice.totalAmount}`);

    if (invoice.cdc) {
      doc.moveDown();
      doc.fontSize(8).text(`CDC: ${invoice.cdc}`);
    }

    doc.moveDown(2);
    doc.fontSize(10).text('Items:');
    invoice.items.forEach((item, i) => {
      doc.text(`${i + 1}. ${item.description} - Cant: ${item.qty} - Total: ${item.total}`);
    });

    doc.fontSize(7).moveDown(3);
    doc.text('Documento generado sin XML SIFEN', { align: 'center' });

    doc.end();

    return new Promise((resolve, reject) => {
      stream.on('finish', () => resolve(filePath));
      stream.on('error', reject);
    });
  }

  /**
   * Método principal: decide si generar KuDE oficial o PDF simple
   */
  async generateInvoicePDF(invoice: PDFInvoiceData): Promise<string> {
    // Si tiene XML, generar KuDE oficial
    if (invoice.xmlContent) {
      try {
        return await this.generateKuDE(invoice.xmlContent, invoice.id);
      } catch (error) {
        console.warn('Error generando KuDE oficial, usando PDF simple:', error);
        return await this.generateSimplePDF(invoice);
      }
    }

    // Si no tiene XML, generar PDF simple
    return await this.generateSimplePDF(invoice);
  }

  /**
   * Convierte PDF a base64
   */
  async pdfToBase64(filePath: string): Promise<string> {
    try {
      const buffer = fs.readFileSync(filePath);
      return buffer.toString('base64');
    } catch (error) {
      console.error('Error convirtiendo PDF a base64:', error);
      throw error;
    }
  }

  /**
   * Elimina un archivo PDF
   */
  async deletePDF(filePath: string): Promise<boolean> {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        console.log(`PDF eliminado: ${filePath}`);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error eliminando PDF:', error);
      return false;
    }
  }
}

// Singleton
export const pdfSifenService = new PDFSifenService();
