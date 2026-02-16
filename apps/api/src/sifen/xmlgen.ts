import xmlgen from 'facturacionelectronicapy-xmlgen';
import { z } from 'zod';
import type { Invoice, InvoiceItem } from '@prisma/client';
import pyLocations from './catalogs/py-locations.json';

export const CompanyConfigSchema = z
  .object({
    params: z.record(z.any()).optional(),
    data: z.record(z.any()).optional(),
    options: z.record(z.any()).optional(),
  })
  .passthrough();

type InvoiceWithItems = Invoice & { items: InvoiceItem[] };

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toRecord(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error(`${path} debe ser un objeto`);
  }
  return value;
}

function ensureRecord(
  parent: Record<string, unknown>,
  key: string,
): Record<string, unknown> {
  const current = parent[key];
  if (!isRecord(current)) {
    const created: Record<string, unknown> = {};
    parent[key] = created;
    return created;
  }
  return current;
}

function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function formatLocalDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatLocalDateTime(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
}

function normalizePhone(value: unknown, fallback: string) {
  if (typeof value !== 'string') return fallback;
  const digits = value.replace(/\D/g, '');
  return digits.length >= 6 && digits.length <= 15 ? digits : fallback;
}

function setIfPresent(obj: Record<string, unknown> | undefined, key: string, value: unknown) {
  if (!obj) return;
  if (key in obj || Object.keys(obj).length === 0) {
    obj[key] = value;
  }
}

function buildItem(
  template: Record<string, unknown> | undefined,
  item: InvoiceItem,
): Record<string, unknown> {
  const base = template ? { ...template } : {};

  const qty = Number(item.qty);
  const unitPrice = Number(item.unitPrice);
  const total = Number(item.total);

  setIfPresent(base, 'descripcion', item.description);
  setIfPresent(base, 'description', item.description);
  setIfPresent(base, 'cantidad', qty);
  setIfPresent(base, 'qty', qty);
  setIfPresent(base, 'precioUnitario', unitPrice);
  setIfPresent(base, 'unitPrice', unitPrice);
  setIfPresent(base, 'total', total);

  // Ensure ivaTipo is set (1 = Gravado IVA)
  if (!('ivaTipo' in base)) {
    base.ivaTipo = 1;
  }

  // Ensure iva is set (10% for gravado IVA)
  if (!('iva' in base)) {
    base.iva = 10;
  }

  if (Object.keys(base).length === 0) {
    return {
      descripcion: item.description,
      cantidad: qty,
      precioUnitario: unitPrice,
      total,
      ivaTipo: 1,
      iva: 10,
    };
  }

  return base;
}

function applyInvoiceToData(data: Record<string, unknown>, invoice: InvoiceWithItems) {
  const fecha = formatLocalDateTime(new Date(invoice.createdAt));
  data.fecha = fecha;

  const cliente = data.cliente as Record<string, unknown> | undefined;
  setIfPresent(cliente, 'razonSocial', invoice.customerName);
  setIfPresent(cliente, 'nombre', invoice.customerName);
  setIfPresent(cliente, 'numeroDocumento', invoice.customerDoc);
  setIfPresent(cliente, 'documentoNumero', invoice.customerDoc);
  const contribuyente = cliente?.contribuyente ?? null;

  if (contribuyente === true) {
    // If it is a contributor, keep RUC in sync.
    setIfPresent(cliente, 'ruc', invoice.customerDoc);
    // For contributors: tipoOperacion = 1 (B2B)
    setIfPresent(cliente, 'tipoOperacion', 1);
  } else {
    // If it is not a contributor, keep document number and avoid touching RUC.
    setIfPresent(cliente, 'documentoNumero', invoice.customerDoc);
    setIfPresent(cliente, 'numeroDocumento', invoice.customerDoc);
    // For non-contributors: tipoOperacion = 2 (B2C)
    setIfPresent(cliente, 'tipoOperacion', 2);
  }

  const factura = data.factura as Record<string, unknown> | undefined;
  setIfPresent(factura, 'moneda', invoice.currency);

  if (factura) {
    const existingItems = Array.isArray(factura.items)
      ? (factura.items as Record<string, unknown>[])
      : [];
    const template = existingItems[0];
    factura.items = invoice.items.map((item) => buildItem(template, item));
  }

  const rootItems = Array.isArray(data.items)
    ? (data.items as Record<string, unknown>[])
    : [];
  const rootTemplate = rootItems[0];
  const mappedRootItems = invoice.items.map((item) => buildItem(rootTemplate, item));
  data.items = mappedRootItems;
}

const defaultLocation = pyLocations.default;

function devWarn(message: string) {
  if (process.env.NODE_ENV !== 'production') {
    console.warn(`[SIFEN DEV] ${message}`);
  }
}

function ensureEstablecimientos(
  params: Record<string, unknown>,
): Record<string, unknown>[] {
  const existing = Array.isArray(params.establecimientos)
    ? params.establecimientos.filter(isRecord)
    : [];

  const baseList =
    existing.length > 0
      ? existing
      : [
          {
            codigo: '001',
            denominacion: 'Casa Matriz',
            direccion: 'Avda. Principal',
            numeroCasa: '123',
            telefono: '021123456',
            email: 'facturacion@demo.com',
          },
        ];

  const normalized = baseList.map((establecimiento) => {
    const draft = { ...establecimiento };
    draft.codigo = typeof draft.codigo === 'string' && draft.codigo.trim() ? draft.codigo : '001';
    draft.denominacion =
      typeof draft.denominacion === 'string' && draft.denominacion.trim()
        ? draft.denominacion
        : 'Casa Matriz';
    draft.direccion =
      typeof draft.direccion === 'string' && draft.direccion.trim()
        ? draft.direccion
        : 'Avda. Principal';
    draft.numeroCasa =
      typeof draft.numeroCasa === 'string' && draft.numeroCasa.trim()
        ? draft.numeroCasa
        : '123';
    draft.telefono = normalizePhone(draft.telefono, '021123456');
    draft.email =
      typeof draft.email === 'string' && draft.email.includes('@')
        ? draft.email
        : 'facturacion@demo.com';

    draft.departamento = toNumber(draft.departamento) ?? defaultLocation.departamento.id;
    draft.distrito = toNumber(draft.distrito) ?? defaultLocation.distrito.id;
    draft.ciudad = toNumber(draft.ciudad) ?? defaultLocation.ciudad.id;

    return draft;
  });

  params.establecimientos = normalized;
  return normalized;
}

function normalizeSifenConfig(config: unknown, invoice: InvoiceWithItems) {
  const root = toRecord(cloneJson(config), 'companyConfig');
  if (!isRecord(root.params)) {
    throw new Error('SIFEN config incompleta: falta params');
  }
  if (!isRecord(root.data)) {
    throw new Error('SIFEN config incompleta: falta data');
  }

  const params = root.params;
  const data = root.data;

  if (typeof params.fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(params.fecha)) {
    params.fecha = formatLocalDate(new Date());
  }

  if (
    typeof params.timbradoNumero !== 'string' ||
    params.timbradoNumero.trim().length !== 8
  ) {
    params.timbradoNumero = '12345678';
    devWarn('params.timbradoNumero faltante/invalido. Usando 12345678');
  }

  const timbrado = ensureRecord(params, 'timbrado');
  if (typeof timbrado.numero !== 'string' || timbrado.numero.trim().length !== 8) {
    timbrado.numero = String(params.timbradoNumero);
  }
  if (typeof timbrado.fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(timbrado.fecha)) {
    timbrado.fecha = String(params.fecha);
  }
  if (typeof timbrado.establecimiento !== 'string' || timbrado.establecimiento.trim().length === 0) {
    timbrado.establecimiento = '001';
  }
  if (typeof timbrado.punto !== 'string' || timbrado.punto.trim().length === 0) {
    timbrado.punto = '001';
  }

  if (!Array.isArray(params.actividadesEconomicas) || params.actividadesEconomicas.length === 0) {
    params.actividadesEconomicas = [
      {
        codigo: '1254',
        descripcion: 'Desarrollo de Software',
      },
    ];
    devWarn('params.actividadesEconomicas faltante. Usando valor DEV');
  }

  const contribuyente = ensureRecord(params, 'contribuyente');
  if (
    !Array.isArray(contribuyente.actividadEconomica) ||
    contribuyente.actividadEconomica.length === 0
  ) {
    contribuyente.actividadEconomica = cloneJson(params.actividadesEconomicas);
  }

  const establecimientos = ensureEstablecimientos(params);
  const firstEstablecimiento = establecimientos[0];

  data.tipoDocumento = toNumber(data.tipoDocumento) ?? 1;
  data.tipoImpuesto = toNumber(data.tipoImpuesto) ?? 1;
  data.tipoContribuyente = toNumber(data.tipoContribuyente) ?? 1;
  data.tipoRegimen = toNumber(data.tipoRegimen) ?? 1;
  data.punto =
    typeof data.punto === 'string' && data.punto.trim().length > 0 ? data.punto : '001';
  data.numero = toNumber(data.numero) ?? 1;
  data.fecha =
    typeof data.fecha === 'string' && data.fecha.trim().length > 0
      ? data.fecha
      : formatLocalDateTime(new Date(invoice.createdAt));

  const cliente = ensureRecord(data, 'cliente');
  cliente.contribuyente =
    typeof cliente.contribuyente === 'boolean' ? cliente.contribuyente : false;
  cliente.tipoOperacion = toNumber(cliente.tipoOperacion) ?? 2;
  cliente.documentoTipo = toNumber(cliente.documentoTipo) ?? 1;
  cliente.documentoNumero =
    typeof cliente.documentoNumero === 'string' && cliente.documentoNumero.trim().length > 0
      ? cliente.documentoNumero
      : invoice.customerDoc;
  cliente.nombre =
    typeof cliente.nombre === 'string' && cliente.nombre.trim().length > 0
      ? cliente.nombre
      : invoice.customerName;
  cliente.razonSocial =
    typeof cliente.razonSocial === 'string' && cliente.razonSocial.trim().length > 0
      ? cliente.razonSocial
      : invoice.customerName;
  cliente.pais =
    typeof cliente.pais === 'string' && cliente.pais.trim().length > 0 ? cliente.pais : 'PRY';
  cliente.paisDescripcion =
    typeof cliente.paisDescripcion === 'string' && cliente.paisDescripcion.trim().length > 0
      ? cliente.paisDescripcion
      : 'Paraguay';
  cliente.email =
    typeof cliente.email === 'string' && cliente.email.includes('@')
      ? cliente.email
      : 'cliente@demo.com';
  cliente.telefono = normalizePhone(cliente.telefono, '0981123456');
  cliente.departamento = toNumber(cliente.departamento) ?? (firstEstablecimiento.departamento as number);
  cliente.distrito = toNumber(cliente.distrito) ?? (firstEstablecimiento.distrito as number);
  cliente.ciudad = toNumber(cliente.ciudad) ?? (firstEstablecimiento.ciudad as number);

  const factura = ensureRecord(data, 'factura');
  factura.moneda =
    typeof factura.moneda === 'string' && factura.moneda.trim().length > 0
      ? factura.moneda
      : invoice.currency;
  factura.presencia = toNumber(factura.presencia) ?? 1;

  applyInvoiceToData(data, invoice);

  const facturaItems = Array.isArray(factura.items)
    ? (factura.items as Record<string, unknown>[])
    : [];
  data.items = facturaItems;

  const condicion = ensureRecord(data, 'condicion');
  condicion.tipo = toNumber(condicion.tipo) ?? 1;
  if (!Array.isArray(condicion.entregas) || condicion.entregas.length === 0) {
    condicion.entregas = [
      {
        tipo: 1,
        monto: Number(invoice.totalAmount),
        moneda: factura.moneda,
        cambio: 1,
      },
    ];
  }

  return root;
}

function extractCdc(xml: string) {
  const match = xml.match(/<dCDC>([^<]+)<\/dCDC>/i);
  return match?.[1]?.trim();
}

function requireValue<T>(value: T | null | undefined, path: string): T {
  if (value === undefined || value === null) {
    throw new Error(`Completa ${path}`);
  }
  return value;
}

function requireNumber(value: unknown, path: string): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`Completa ${path} con numero valido`);
  }
  return value;
}

function requireString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Completa ${path} con texto`);
  }
  return value;
}

function requireBoolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') {
    throw new Error(`Completa ${path} con true/false`);
  }
  return value;
}

function requireArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new Error(`Completa ${path} como array`);
  }
  return value;
}

function preflightValidate(params: Record<string, unknown>, data: Record<string, unknown>) {
  requireValue(params, 'params');
  requireValue(data, 'data');

  requireNumber(data.tipoDocumento, 'data.tipoDocumento');
  requireNumber(data.tipoImpuesto, 'data.tipoImpuesto');

  const cliente = requireValue(data.cliente, 'data.cliente') as Record<string, unknown>;
  requireBoolean(cliente.contribuyente, 'data.cliente.contribuyente');
  requireNumber(cliente.tipoOperacion, 'data.cliente.tipoOperacion');
  requireNumber(cliente.documentoTipo, 'data.cliente.documentoTipo');
  requireString(cliente.documentoNumero, 'data.cliente.documentoNumero');
  requireString(cliente.pais, 'data.cliente.pais');

  const factura = requireValue(data.factura, 'data.factura') as Record<string, unknown>;
  requireString(factura.moneda, 'data.factura.moneda');
  requireNumber(factura.presencia, 'data.factura.presencia');
  const facturaItems = requireArray(factura.items, 'data.factura.items');
  if (facturaItems.length === 0) {
    throw new Error('Completa data.factura.items con al menos 1 item');
  }

  const rootItems = requireArray(data.items, 'data.items');
  if (rootItems.length === 0) {
    throw new Error('Completa data.items con al menos 1 item');
  }

  const condicion = requireValue(data.condicion, 'data.condicion') as Record<string, unknown>;
  requireNumber(condicion.tipo, 'data.condicion.tipo');
  const entregas = requireArray(condicion.entregas, 'data.condicion.entregas');
  if (entregas.length === 0) {
    throw new Error('Completa data.condicion.entregas con al menos 1 entrega');
  }

  const establecimientos = requireArray(params.establecimientos, 'params.establecimientos');
  if (establecimientos.length === 0) {
    throw new Error('Completa params.establecimientos con al menos 1 establecimiento');
  }

  const paramsFecha = requireString(params.fecha, 'params.fecha');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paramsFecha)) {
    throw new Error('Completa params.fecha con formato YYYY-MM-DD');
  }

  const timbradoNumero = requireString(params.timbradoNumero, 'params.timbradoNumero');
  if (timbradoNumero.trim().length !== 8) {
    throw new Error('Completa params.timbradoNumero con 8 digitos');
  }

  const actividades = requireArray(params.actividadesEconomicas, 'params.actividadesEconomicas');
  if (actividades.length === 0) {
    throw new Error('Completa params.actividadesEconomicas con al menos 1 actividad');
  }

  const establecimiento = requireValue(establecimientos[0], 'params.establecimientos[0]') as Record<
    string,
    unknown
  >;
  requireString(establecimiento.codigo, 'params.establecimientos[0].codigo');
  requireString(establecimiento.denominacion, 'params.establecimientos[0].denominacion');
  requireString(establecimiento.direccion, 'params.establecimientos[0].direccion');
  requireString(establecimiento.numeroCasa, 'params.establecimientos[0].numeroCasa');
  requireNumber(establecimiento.departamento, 'params.establecimientos[0].departamento');
  requireNumber(establecimiento.distrito, 'params.establecimientos[0].distrito');
  requireNumber(establecimiento.ciudad, 'params.establecimientos[0].ciudad');
  const tel = requireString(establecimiento.telefono, 'params.establecimientos[0].telefono');
  if (tel.length < 6 || tel.length > 15) {
    throw new Error('Completa params.establecimientos[0].telefono (6..15 digitos)');
  }
  requireString(establecimiento.email, 'params.establecimientos[0].email');

  if (condicion.credito && typeof condicion.credito === 'object') {
    const credito = condicion.credito as Record<string, unknown>;
    if (credito.infoCuotas !== undefined) {
      requireArray(credito.infoCuotas, 'data.condicion.credito.infoCuotas');
    }
  }
}

export async function buildDEXML(companyConfig: unknown, invoice: InvoiceWithItems) {
  const parsed = CompanyConfigSchema.parse(companyConfig);
  const normalized = normalizeSifenConfig(parsed, invoice);
  const params = toRecord(normalized.params, 'params');
  const data = toRecord(normalized.data, 'data');
  preflightValidate(params, data);

  const options = normalized.options as Parameters<typeof xmlgen.generateXMLDE>[2];
  const xml = await xmlgen.generateXMLDE(params, data, options);
  const cdc = extractCdc(xml);

  return { xml, cdc };
}
