import axios, { AxiosInstance } from 'axios';
import { env } from '../env';

interface EvolutionAPIResponse {
  instance?: {
    instanceName: string;
    status: string;
  };
  qrcode?: {
    base64: string;
    code: string;
  };
  message?: string;
}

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

class WhatsAppService {
  private api: AxiosInstance;
  private instanceName: string;

  constructor() {
    this.instanceName = env.WHATSAPP_INSTANCE_NAME;
    this.api = axios.create({
      baseURL: env.EVOLUTION_API_URL,
      headers: {
        apikey: env.EVOLUTION_API_KEY,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });
  }

  /**
   * Crea una nueva instancia de WhatsApp
   */
  async createInstance(): Promise<EvolutionAPIResponse> {
    try {
      const response = await this.api.post('/instance/create', {
        instanceName: this.instanceName,
        qrcode: true,
        integration: 'WHATSAPP-BAILEYS',
      });
      return response.data;
    } catch (error) {
      console.error('Error creating instance:', error);
      throw error;
    }
  }

  /**
   * Obtiene el código QR para conectar WhatsApp
   */
  async getQRCode(): Promise<string | null> {
    try {
      const response = await this.api.get(`/instance/connect/${this.instanceName}`);
      return response.data?.qrcode?.base64 || null;
    } catch (error) {
      console.error('Error getting QR code:', error);
      return null;
    }
  }

  /**
   * Verifica el estado de la instancia
   */
  async getInstanceStatus(): Promise<string> {
    try {
      const response = await this.api.get(`/instance/connectionState/${this.instanceName}`);
      return response.data?.instance?.state || 'close';
    } catch (error) {
      console.error('Error getting instance status:', error);
      return 'close';
    }
  }

  /**
   * Envía un mensaje de texto
   */
  async sendMessage(params: SendMessageParams): Promise<boolean> {
    try {
      const formattedNumber = this.formatPhoneNumber(params.number);

      await this.api.post(`/message/sendText/${this.instanceName}`, {
        number: formattedNumber,
        text: params.message,
        delay: 1000,
      });

      console.log(`Message sent to ${formattedNumber}`);
      return true;
    } catch (error) {
      console.error('Error sending message:', error);
      return false;
    }
  }

  /**
   * Envía un archivo PDF
   */
  async sendPDF(params: SendMediaParams): Promise<boolean> {
    try {
      const formattedNumber = this.formatPhoneNumber(params.number);

      const payload: any = {
        number: formattedNumber,
        caption: params.caption || '',
        delay: 1000,
      };

      // Enviar por base64 (preferido)
      if (params.mediaBase64) {
        payload.mediatype = 'document';
        payload.media = params.mediaBase64;
        payload.fileName = params.fileName || 'factura.pdf';
        payload.mimetype = params.mimeType || 'application/pdf';
      }

      await this.api.post(`/message/sendMedia/${this.instanceName}`, payload);

      console.log(`PDF sent to ${formattedNumber}`);
      return true;
    } catch (error) {
      console.error('Error sending PDF:', error);
      return false;
    }
  }

  /**
   * Formatea el número de teléfono al formato requerido
   * Formato: [código país][código área][número]@s.whatsapp.net
   * Ejemplo Paraguay: 595981123456@s.whatsapp.net
   */
  private formatPhoneNumber(number: string): string {
    // Remover espacios, guiones y paréntesis
    let cleaned = number.replace(/[\s\-()]/g, '');

    // Si no empieza con código de país, agregar 595 (Paraguay)
    if (!cleaned.startsWith('595')) {
      // Si empieza con 0, removerlo
      if (cleaned.startsWith('0')) {
        cleaned = cleaned.substring(1);
      }
      cleaned = '595' + cleaned;
    }

    return cleaned + '@s.whatsapp.net';
  }

  /**
   * Logout de la instancia
   */
  async logout(): Promise<boolean> {
    try {
      await this.api.delete(`/instance/logout/${this.instanceName}`);
      console.log('Instance logged out');
      return true;
    } catch (error) {
      console.error('Error logging out:', error);
      return false;
    }
  }

  /**
   * Elimina la instancia
   */
  async deleteInstance(): Promise<boolean> {
    try {
      await this.api.delete(`/instance/delete/${this.instanceName}`);
      console.log('Instance deleted');
      return true;
    } catch (error) {
      console.error('Error deleting instance:', error);
      return false;
    }
  }
}

// Singleton
export const whatsappService = new WhatsAppService();
