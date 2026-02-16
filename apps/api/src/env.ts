import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(3001),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(1),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  XML_OUTPUT_DIR: z.string().default('./storage/xml'),

  // WhatsApp Evolution API
  EVOLUTION_API_URL: z.string().default('http://localhost:8080'),
  EVOLUTION_API_KEY: z.string().min(1),
  WHATSAPP_INSTANCE_NAME: z.string().default('factupy'),

  // PDF Generation
  PDF_OUTPUT_DIR: z.string().default('./storage/pdf'),
});

export const env = envSchema.parse(process.env);
