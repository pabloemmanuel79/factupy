import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { env } from '../env';
import type { Invoice, InvoiceItem } from '@prisma/client';

interface PDFInvoiceData extends Invoice {
  items: InvoiceItem[];
  companyName: string;
  companyRUC: string;
  companyAddress?: string;
  companyPhone?: string;
}

class PDFService {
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
   * Genera el PDF de la factura (KuDE - Representación Gráfica)
   */
  async generateInvoicePDF(invoice: PDFInvoiceData): Promise<string> {
    return new Promise((resolve, reject) => {
      try {
        const fileName = `factura_${invoice.id}_${Date.now()}.pdf`;
        const filePath = path.join(this.outputDir, fileName);

        const doc = new PDFDocument({
          size: 'A4',
          margins: { top: 50, bottom: 50, left: 50, right: 50 },
        });

        const stream = fs.createWriteStream(filePath);
        doc.pipe(stream);

        // Header - Empresa
        doc
          .fontSize(20)
          .font('Helvetica-Bold')
          .text(invoice.companyName, { align: 'center' });

        doc.fontSize(10).font('Helvetica').moveDown(0.5);

        if (invoice.companyAddress) {
          doc.text(invoice.companyAddress, { align: 'center' });
        }

        doc.text(`RUC: ${invoice.companyRUC}`, { align: 'center' });

        if (invoice.companyPhone) {
          doc.text(`Tel: ${invoice.companyPhone}`, { align: 'center' });
        }

        doc.moveDown(1);
        doc.strokeColor('#000').lineWidth(1).moveTo(50, doc.y).lineTo(545, doc.y).stroke();
        doc.moveDown(0.5);

        // Título - FACTURA
        doc.fontSize(16).font('Helvetica-Bold').text('FACTURA ELECTRÓNICA', { align: 'center' });
        doc.moveDown(0.5);

        // Información de la factura
        const infoY = doc.y;
        doc.fontSize(10).font('Helvetica');

        // Columna izquierda
        doc.text(`Nro. Factura: ${invoice.id.substring(0, 8)}`, 50, infoY);
        doc.text(`Fecha: ${new Date(invoice.createdAt).toLocaleDateString('es-PY')}`, 50, doc.y);
        doc.text(`Moneda: ${invoice.currency}`, 50, doc.y);

        // CDC (si existe)
        const cdc = invoice.cdc ?? undefined;
        if (cdc) {
          doc.moveDown(0.5);
          doc.fontSize(8).text(`CDC: ${cdc}`, 50, doc.y);
          doc.fontSize(10);
        }

        doc.moveDown(1);

        // Cliente
        doc.strokeColor('#000').lineWidth(1).moveTo(50, doc.y).lineTo(545, doc.y).stroke();
        doc.moveDown(0.5);

        doc.fontSize(12).font('Helvetica-Bold').text('DATOS DEL CLIENTE', 50, doc.y);
        doc.moveDown(0.5);

        doc.fontSize(10).font('Helvetica');
        doc.text(`Cliente: ${invoice.customerName}`, 50, doc.y);
        doc.text(`RUC/CI: ${invoice.customerDoc}`, 50, doc.y);

        if (invoice.customerAddress) {
          doc.text(`Dirección: ${invoice.customerAddress}`, 50, doc.y);
        }

        doc.moveDown(1);

        // Tabla de items
        doc.strokeColor('#000').lineWidth(1).moveTo(50, doc.y).lineTo(545, doc.y).stroke();
        doc.moveDown(0.5);

        // Headers de la tabla
        const tableTop = doc.y;
        doc.fontSize(10).font('Helvetica-Bold');

        doc.text('CANT', 50, tableTop, { width: 50 });
        doc.text('DESCRIPCIÓN', 110, tableTop, { width: 250 });
        doc.text('P. UNIT', 370, tableTop, { width: 80, align: 'right' });
        doc.text('TOTAL', 460, tableTop, { width: 85, align: 'right' });

        doc.moveDown(0.5);
        doc.strokeColor('#000').lineWidth(0.5).moveTo(50, doc.y).lineTo(545, doc.y).stroke();
        doc.moveDown(0.5);

        // Items
        doc.font('Helvetica');
        let subtotal = 0;

        invoice.items.forEach((item) => {
          const itemY = doc.y;

          doc.text(item.qty.toString(), 50, itemY, { width: 50 });
          doc.text(item.description, 110, itemY, { width: 250 });
          doc.text(this.formatCurrency(Number(item.unitPrice)), 370, itemY, {
            width: 80,
            align: 'right',
          });
          doc.text(this.formatCurrency(Number(item.total)), 460, itemY, {
            width: 85,
            align: 'right',
          });

          subtotal += Number(item.total);
          doc.moveDown(1);
        });

        doc.moveDown(0.5);
        doc.strokeColor('#000').lineWidth(1).moveTo(50, doc.y).lineTo(545, doc.y).stroke();
        doc.moveDown(0.5);

        // Totales
        const totalsX = 370;
        doc.fontSize(10).font('Helvetica-Bold');

        doc.text('SUBTOTAL:', totalsX, doc.y, { width: 90, align: 'right' });
        doc.text(this.formatCurrency(subtotal), 460, doc.y, { width: 85, align: 'right' });
        doc.moveDown(0.5);

        // IVA (asumiendo 10% si aplica)
        const iva = subtotal * 0.1;
        doc.text('IVA 10%:', totalsX, doc.y, { width: 90, align: 'right' });
        doc.text(this.formatCurrency(iva), 460, doc.y, { width: 85, align: 'right' });
        doc.moveDown(0.5);

        const total = subtotal + iva;
        doc.fontSize(12);
        doc.text('TOTAL:', totalsX, doc.y, { width: 90, align: 'right' });
        doc.text(this.formatCurrency(total), 460, doc.y, { width: 85, align: 'right' });

        doc.moveDown(2);

        // Footer - Estado
        doc.fontSize(8).font('Helvetica');
        doc.text(`Estado: ${invoice.status}`, 50, doc.y, { align: 'center' });

        const cdcFooter = invoice.cdc ?? undefined;
        if (cdcFooter) {
          doc.moveDown(0.5);
          doc.fontSize(7);
          doc.text(
            'Este documento es una representación gráfica de la Factura Electrónica',
            50,
            doc.y,
            { align: 'center' }
          );
          doc.text('Verifique su autenticidad en el sitio web de la SET', 50, doc.y, {
            align: 'center',
          });
        }

        doc.end();

        stream.on('finish', () => {
          console.log(`PDF generated: ${filePath}`);
          resolve(filePath);
        });

        stream.on('error', (error) => {
          console.error('Error generating PDF:', error);
          reject(error);
        });
      } catch (error) {
        console.error('Error in generateInvoicePDF:', error);
        reject(error);
      }
    });
  }

  /**
   * Convierte el PDF a base64 para enviar por WhatsApp
   */
  async pdfToBase64(filePath: string): Promise<string> {
    try {
      const buffer = fs.readFileSync(filePath);
      return buffer.toString('base64');
    } catch (error) {
      console.error('Error converting PDF to base64:', error);
      throw error;
    }
  }

  /**
   * Formatea números como moneda
   */
  private formatCurrency(amount: number): string {
    return new Intl.NumberFormat('es-PY', {
      style: 'currency',
      currency: 'PYG',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  }

  /**
   * Elimina un archivo PDF
   */
  async deletePDF(filePath: string): Promise<boolean> {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        console.log(`PDF deleted: ${filePath}`);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error deleting PDF:', error);
      return false;
    }
  }
}

// Singleton
export const pdfService = new PDFService();
