# 🚀 FactuPy - Integración WhatsApp

Sistema de facturación electrónica SIFEN con WhatsApp para Paraguay.

## 📋 Características Implementadas

- ✅ Generación de XML SIFEN compatible
- ✅ Generación de PDF/KuDE (representación gráfica)
- ✅ Envío automático de facturas por WhatsApp
- ✅ Webhook para recibir mensajes de WhatsApp
- ✅ API REST completa con autenticación JWT
- ✅ Multi-tenant (separación por empresa)

## 🛠️ Instalación y Configuración

### 1. Requisitos Previos

- Node.js 18+
- pnpm 9.15.2+
- Docker y Docker Compose
- PostgreSQL 16 (via Docker)

### 2. Instalar Dependencias

```bash
# En el directorio raíz del proyecto
pnpm install
```

### 3. Levantar Base de Datos y Evolution API

```bash
# Levantar PostgreSQL + Redis + Evolution API
cd infra
docker-compose up -d

# Verificar que los contenedores estén corriendo
docker ps
```

Deberías ver 3 contenedores corriendo:
- `facturacion-postgres` (puerto 5432)
- `facturacion-redis` (puerto 6379)
- `facturacion-evolution` (puerto 8080)

### 4. Configurar Variables de Entorno

El archivo `.env` ya está configurado en `apps/api/.env` con:

```env
PORT=3001
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/facturacion?schema=public"
JWT_SECRET="dev_secret_change_me"
CORS_ORIGIN="http://localhost:3000"
XML_OUTPUT_DIR="./storage/xml"

# WhatsApp Evolution API
EVOLUTION_API_URL="http://localhost:8080"
EVOLUTION_API_KEY="CHANGE_THIS_TO_SECURE_KEY_123456"
WHATSAPP_INSTANCE_NAME="factupy"

# PDF Generation
PDF_OUTPUT_DIR="./storage/pdf"
```

⚠️ **IMPORTANTE**: Cambia `EVOLUTION_API_KEY` a una clave segura antes de producción.

### 5. Ejecutar Migraciones y Seed

```bash
# Desde el directorio raíz
pnpm --filter api prisma:migrate
pnpm --filter api db:seed
```

Esto creará:
- Usuario demo: `admin@demo.com` / `admin123`
- Empresa demo con RUC
- Factura de ejemplo

### 6. Iniciar el Sistema

```bash
# Desde el directorio raíz
pnpm dev
```

Esto iniciará:
- **Backend API**: http://localhost:3001
- **Frontend Web**: http://localhost:3000

## 📱 Configuración de WhatsApp

### 1. Conectar WhatsApp

```bash
# Hacer login en el frontend
# Ir a http://localhost:3000/login
# Email: admin@demo.com
# Password: admin123
```

Luego, usando una herramienta como Postman o curl:

```bash
# POST /whatsapp/connect
curl -X POST http://localhost:3001/whatsapp/connect \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json"
```

Respuesta:
```json
{
  "message": "Instance created. Please scan the QR code.",
  "qrCode": "data:image/png;base64,iVBORw0KG...",
  "instance": {
    "instanceName": "factupy",
    "status": "connecting"
  }
}
```

### 2. Escanear Código QR

- Copia el valor de `qrCode` (es una imagen base64)
- Pégalo en tu navegador o usa una herramienta para convertirlo a imagen
- Escanea el QR con tu WhatsApp (WhatsApp > Dispositivos vinculados > Vincular un dispositivo)

### 3. Verificar Estado de Conexión

```bash
# GET /whatsapp/status
curl http://localhost:3001/whatsapp/status \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

Respuesta:
```json
{
  "status": "open"  // "open" = conectado, "close" = desconectado
}
```

## 💼 Uso del Sistema

### 1. Crear una Factura

**Opción A: Frontend Web**
- Ve a http://localhost:3000/invoices
- Completa el formulario y haz clic en "Create Invoice"

**Opción B: API REST**
```bash
curl -X POST http://localhost:3001/invoices \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "customerName": "Juan Pérez",
    "customerDoc": "1234567-8",
    "currency": "PYG",
    "item": {
      "description": "Cemento Portland 50kg",
      "qty": 10,
      "unitPrice": 50000
    }
  }'
```

### 2. Enviar Factura por WhatsApp

```bash
# POST /whatsapp/send-invoice/:id
curl -X POST http://localhost:3001/whatsapp/send-invoice/INVOICE_ID \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "phoneNumber": "0981123456"
  }'
```

**Formatos de número soportados:**
- `0981123456` (se convierte a `595981123456`)
- `595981123456`
- `+595981123456`

El sistema:
1. Genera el PDF de la factura
2. Lo convierte a base64
3. Lo envía por WhatsApp con caption informativo

### 3. Generar XML SIFEN

```bash
# POST /invoices/:id/xml
curl -X POST http://localhost:3001/invoices/INVOICE_ID/xml \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

⚠️ **Nota**: Requiere que la empresa tenga configurado `sifenConfigJson` en la base de datos.

## 🔌 API Endpoints

### Autenticación
- `POST /auth/login` - Login con email/password

### Facturas
- `GET /invoices` - Listar facturas
- `GET /invoices/:id` - Ver detalle de factura
- `POST /invoices` - Crear factura
- `PUT /invoices/:id` - Actualizar factura
- `DELETE /invoices/:id` - Eliminar factura
- `POST /invoices/:id/xml` - Generar XML SIFEN

### WhatsApp (requiere autenticación)
- `POST /whatsapp/connect` - Conectar WhatsApp y obtener QR
- `GET /whatsapp/status` - Ver estado de conexión
- `POST /whatsapp/send-invoice/:id` - Enviar factura por WhatsApp
- `POST /whatsapp/logout` - Desconectar WhatsApp

### Webhooks
- `POST /webhooks/whatsapp` - Recibir mensajes de WhatsApp (configurado en Evolution API)

## 🧪 Pruebas End-to-End

### Flujo completo:

1. **Login**
```bash
curl -X POST http://localhost:3001/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@demo.com", "password": "admin123"}'
```

2. **Conectar WhatsApp**
```bash
curl -X POST http://localhost:3001/whatsapp/connect \
  -H "Cookie: token=YOUR_TOKEN_FROM_LOGIN"
```

3. **Escanear QR** (del paso anterior)

4. **Crear Factura**
```bash
curl -X POST http://localhost:3001/invoices \
  -H "Cookie: token=YOUR_TOKEN_FROM_LOGIN" \
  -H "Content-Type: application/json" \
  -d '{
    "customerName": "Test Customer",
    "customerDoc": "12345678",
    "currency": "PYG",
    "item": {
      "description": "Producto de prueba",
      "qty": 1,
      "unitPrice": 100000
    }
  }'
```

5. **Enviar por WhatsApp**
```bash
curl -X POST http://localhost:3001/whatsapp/send-invoice/INVOICE_ID_FROM_STEP_4 \
  -H "Cookie: token=YOUR_TOKEN_FROM_LOGIN" \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber": "0981123456"}'
```

## 📁 Estructura de Archivos

```
apps/api/src/
├── services/
│   ├── whatsapp.service.ts   # Integración con Evolution API
│   └── pdf.service.ts         # Generación de PDF/KuDE
├── sifen/
│   └── xmlgen.ts              # Generación de XML SIFEN
├── middleware/
│   └── auth.ts                # Autenticación JWT
├── index.ts                   # Endpoints de la API
├── db.ts                      # Cliente Prisma
└── env.ts                     # Validación de variables de entorno

storage/
├── xml/                       # XMLs generados
└── pdf/                       # PDFs generados
```

## 🐛 Troubleshooting

### Evolution API no conecta

```bash
# Ver logs del contenedor
docker logs facturacion-evolution

# Reiniciar contenedor
docker restart facturacion-evolution
```

### Error "Failed to connect WhatsApp"

- Verifica que Evolution API esté corriendo: `docker ps`
- Verifica que el puerto 8080 esté disponible
- Revisa la configuración de `EVOLUTION_API_URL` en `.env`

### Error "Invalid SIFEN config"

La empresa debe tener configurado el `sifenConfigJson`. Ver el seed en `apps/api/prisma/seed.ts` para un ejemplo de configuración válida.

### WhatsApp se desconecta

WhatsApp puede desconectar la sesión después de cierto tiempo de inactividad. Volver a conectar con `POST /whatsapp/connect`.

## 🚀 Próximos Pasos (TODO)

- [ ] Implementar parser de comandos para crear facturas desde WhatsApp
- [ ] Agregar soporte para múltiples items por factura
- [ ] Implementar generación de QR code en el PDF
- [ ] Agregar validación de RUC con API de SET
- [ ] Implementar envío automático al crear factura
- [ ] Crear interfaz web para gestión de WhatsApp
- [ ] Agregar templates de mensajes personalizables

## 📞 Soporte

Para reportar problemas o sugerir mejoras, crear un issue en el repositorio.

## 📄 Licencia

Ver LICENSE en el repositorio principal.
