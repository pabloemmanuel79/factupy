import type { Prisma } from '@prisma/client';

const DEV_LOCATION = {
  departamento: 1,
  departamentoDescripcion: 'CAPITAL',
  distrito: 1,
  distritoDescripcion: 'ASUNCION (DISTRITO)',
  ciudad: 1,
  ciudadDescripcion: 'ASUNCION (DISTRITO)',
} as const;

export function buildSifenDevConfig(): Prisma.JsonObject {
  return {
    params: {
      fecha: '2026-01-01',
      timbradoNumero: '12345678',
      actividadesEconomicas: [
        {
          codigo: '1254',
          descripcion: 'Desarrollo de Software',
        },
      ],
      establecimientos: [
        {
          codigo: '001',
          denominacion: 'Casa Matriz',
          direccion: 'Avda. Mariscal Lopez',
          numeroCasa: '1234',
          telefono: '021123456',
          email: 'facturacion@demo.com',
          ...DEV_LOCATION,
        },
      ],
      contribuyente: {
        ruc: '80000000-0',
        razonSocial: 'Demo Company',
        nombreFantasia: 'Demo Company',
        telefono: '021123456',
        email: 'facturacion@demo.com',
        actividadEconomica: [
          {
            codigo: '1254',
            descripcion: 'Desarrollo de Software',
          },
        ],
      },
      timbrado: {
        numero: '12345678',
        establecimiento: '001',
        punto: '001',
        fecha: '2026-01-01',
        numeroInicio: '001-001-0000001',
        numeroFin: '001-001-9999999',
      },
    },
    data: {
      tipoDocumento: 1,
      tipoImpuesto: 1,
      tipoContribuyente: 1,
      tipoRegimen: 1,
      punto: '001',
      numero: 1,
      fecha: '2026-01-01T12:00:00',
      cliente: {
        contribuyente: false,
        tipoOperacion: 2,
        documentoTipo: 1,
        documentoNumero: '1234567',
        nombre: 'Cliente Demo',
        razonSocial: 'Cliente Demo',
        pais: 'PRY',
        paisDescripcion: 'Paraguay',
        telefono: '0981123456',
        email: 'cliente@demo.com',
        ...DEV_LOCATION,
      },
      factura: {
        presencia: 1,
        moneda: 'PYG',
        items: [
          {
            codigo: '001',
            descripcion: 'Servicio Demo',
            unidadMedida: 77,
            cantidad: 1,
            precioUnitario: 150000,
            descuento: 0,
            anticipo: 0,
            pais: 'PRY',
            paisDescripcion: 'Paraguay',
            ivaTipo: 1,
            ivaBase: 150000,
            iva: 10,
          },
        ],
      },
      condicion: {
        tipo: 1,
        entregas: [
          {
            tipo: 1,
            monto: 150000,
            moneda: 'PYG',
            cambio: 1,
          },
        ],
      },
      items: [
        {
          codigo: '001',
          descripcion: 'Servicio Demo',
          unidadMedida: 77,
          cantidad: 1,
          precioUnitario: 150000,
          descuento: 0,
          anticipo: 0,
          pais: 'PRY',
          paisDescripcion: 'Paraguay',
          ivaTipo: 1,
          ivaBase: 150000,
          iva: 10,
        },
      ],
    },
    options: {
      testMode: true,
    },
  };
}
