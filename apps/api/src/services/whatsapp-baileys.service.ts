import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  WASocket,
  WAMessage,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import path from 'path';
import fs from 'fs';
import QRCode from 'qrcode-terminal';
import QRCodeImage from 'qrcode';

interface SendMessageParams {
  number: string;
  message: string;
}

interface SendMediaParams {
  number: string;
  caption?: string;
  mediaPath?: string;
  mediaBase64?: string;
  fileName?: string;
  mimeType?: string;
}

class WhatsAppBaileysService {
  private sock: WASocket | null = null;
  private authDir: string;
  private isConnected: boolean = false;
  private qrGenerated: boolean = false;
  private currentQR: string | null = null;

  constructor() {
    this.authDir = path.join(process.cwd(), 'whatsapp-auth');
    if (!fs.existsSync(this.authDir)) {
      fs.mkdirSync(this.authDir, { recursive: true });
    }
  }

  /**
   * Conecta a WhatsApp
   */
  async connect(): Promise<void> {
    if (this.sock && this.isConnected) {
      console.log('WhatsApp ya está conectado');
      return;
    }

    try {
      const { state, saveCreds } = await useMultiFileAuthState(this.authDir);

      this.sock = makeWASocket({
        auth: state,
        printQRInTerminal: false, // Lo haremos manualmente
      });

      // Evento: QR Code
      this.sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr && !this.qrGenerated) {
          console.log('\n📱 ESCANEA ESTE QR CON TU WHATSAPP:\n');
          QRCode.generate(qr, { small: true });
          this.currentQR = qr; // Guardar QR para endpoint
          this.qrGenerated = true;
        }

        if (connection === 'close') {
          const shouldReconnect =
            (lastDisconnect?.error as Boom)?.output?.statusCode !== DisconnectReason.loggedOut;

          console.log('Conexión cerrada:', lastDisconnect?.error, 'Reconectar:', shouldReconnect);

          if (shouldReconnect) {
            await this.connect();
          } else {
            this.isConnected = false;
            this.qrGenerated = false;
          }
        } else if (connection === 'open') {
          console.log('✅ WhatsApp conectado exitosamente!');
          this.isConnected = true;
          this.qrGenerated = false;
        }
      });

      // Guardar credenciales cuando cambien
      this.sock.ev.on('creds.update', saveCreds);

      // Evento: Mensajes entrantes
      this.sock.ev.on('messages.upsert', async ({ messages }) => {
        await this.handleIncomingMessages(messages);
      });
    } catch (error) {
      console.error('Error conectando WhatsApp:', error);
      throw error;
    }
  }

  /**
   * Maneja mensajes entrantes
   */
  private async handleIncomingMessages(messages: WAMessage[]): Promise<void> {
    for (const message of messages) {
      if (message.key.fromMe) continue; // Ignorar mensajes propios

      const from = message.key.remoteJid;
      const text =
        message.message?.conversation ||
        message.message?.extendedTextMessage?.text ||
        '';

      console.log(`📨 Mensaje de ${from}: ${text}`);

      // TODO: Aquí iría el parser de comandos
      // Por ahora solo registramos el mensaje
    }
  }

  /**
   * Envía un mensaje de texto
   */
  async sendMessage(params: SendMessageParams): Promise<boolean> {
    if (!this.sock || !this.isConnected) {
      console.error('WhatsApp no está conectado');
      return false;
    }

    try {
      const jid = this.formatPhoneNumber(params.number);
      await this.sock.sendMessage(jid, { text: params.message });
      console.log(`✅ Mensaje enviado a ${jid}`);
      return true;
    } catch (error) {
      console.error('Error enviando mensaje:', error);
      return false;
    }
  }

  /**
   * Envía un archivo PDF
   */
  async sendPDF(params: SendMediaParams): Promise<boolean> {
    if (!this.sock || !this.isConnected) {
      console.error('WhatsApp no está conectado');
      return false;
    }

    try {
      const jid = this.formatPhoneNumber(params.number);

      let buffer: Buffer;

      if (params.mediaBase64) {
        buffer = Buffer.from(params.mediaBase64, 'base64');
      } else if (params.mediaPath) {
        buffer = fs.readFileSync(params.mediaPath);
      } else {
        throw new Error('Se requiere mediaBase64 o mediaPath');
      }

      await this.sock.sendMessage(jid, {
        document: buffer,
        mimetype: params.mimeType || 'application/pdf',
        fileName: params.fileName || 'documento.pdf',
        caption: params.caption || '',
      });

      console.log(`✅ PDF enviado a ${jid}`);
      return true;
    } catch (error) {
      console.error('Error enviando PDF:', error);
      return false;
    }
  }

  /**
   * Formatea el número de teléfono al formato de WhatsApp
   */
  private formatPhoneNumber(number: string): string {
    // Remover espacios, guiones y paréntesis
    let cleaned = number.replace(/[\s\-()]/g, '');

    // Si no empieza con código de país, agregar 595 (Paraguay)
    if (!cleaned.startsWith('595')) {
      if (cleaned.startsWith('0')) {
        cleaned = cleaned.substring(1);
      }
      cleaned = '595' + cleaned;
    }

    return cleaned + '@s.whatsapp.net';
  }

  /**
   * Verifica si está conectado
   */
  isWhatsAppConnected(): boolean {
    return this.isConnected;
  }

  /**
   * Obtiene el QR code como imagen base64
   */
  async getQRCodeImage(): Promise<string | null> {
    if (!this.currentQR) {
      return null;
    }

    try {
      const qrImage = await QRCodeImage.toDataURL(this.currentQR);
      return qrImage;
    } catch (error) {
      console.error('Error generando QR image:', error);
      return null;
    }
  }

  /**
   * Obtiene el QR code raw
   */
  getCurrentQR(): string | null {
    return this.currentQR;
  }

  /**
   * Desconecta WhatsApp
   */
  async disconnect(): Promise<void> {
    if (this.sock) {
      await this.sock.logout();
      this.sock = null;
      this.isConnected = false;
      console.log('WhatsApp desconectado');
    }
  }
}

// Singleton
export const whatsappBaileysService = new WhatsAppBaileysService();
