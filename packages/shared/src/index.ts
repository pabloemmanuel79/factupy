import { z } from 'zod';

export const InvoiceItemSchema = z.object({
  id: z.string(),
  description: z.string(),
  qty: z.number(),
  unitPrice: z.string(),
  total: z.string(),
});

export const InvoiceListItemSchema = z.object({
  id: z.string(),
  status: z.string(),
  cdc: z.string().nullable().optional(),
  customerName: z.string(),
  customerDoc: z.string(),
  totalAmount: z.string(),
  currency: z.string(),
  createdAt: z.string(),
  xmlPath: z.string().nullable().optional(),
  pdfPath: z.string().nullable().optional(),
});

export const InvoiceDetailSchema = InvoiceListItemSchema.extend({
  items: z.array(InvoiceItemSchema),
});

export type InvoiceListItem = z.infer<typeof InvoiceListItemSchema>;
export type InvoiceDetail = z.infer<typeof InvoiceDetailSchema>;
