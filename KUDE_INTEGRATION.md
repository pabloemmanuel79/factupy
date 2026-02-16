# 📄 Integración KuDE Oficial - SIFEN

## ✅ ¿Qué se Implementó?

El sistema ahora usa las **librerías oficiales de SIFEN** para generar PDFs:

### Librerías Integradas

1. **facturacionelectronicapy-xmlgen** (ya instalada)
   - Genera el XML según estándares SIFEN
   - Calcula el CDC (Código de Control)

2. **facturacionelectronicapy-qrgen** (nueva)
   - Genera QR code oficial SIFEN
   - Compatible con app de verificación SET

3. **facturacionelectronicapy-kude** (nueva)
   - Genera KuDE (Representación Gráfica) oficial
   - PDF con formato aprobado por SIFEN

## 🔄 Flujo Automático

El sistema ahora decide automáticamente qué tipo de PDF generar:

```
¿Tiene XML SIFEN?
    ├─ SÍ → Genera KuDE Oficial (formato SIFEN con QR)
    └─ NO → Genera PDF Simple (fallback básico)
```

### Cuando Envías una Factura por WhatsApp:

1. **Con XML SIFEN** (factura firmada):
   - ✅ Lee el XML guardado
   - ✅ Genera KuDE oficial usando `facturacionelectronicapy-kude`
   - ✅ Incluye QR code de verificación
   - ✅ Formato aprobado por SIFEN
   - ✅ Incluye CDC en el mensaje

2. **Sin XML SIFEN** (factura borrador):
   - ℹ️ Genera PDF simple con PDFKit
   - ℹ️ Solo para pruebas/borradores
   - ⚠️ No válido fiscalmente

## 🚀 Cómo Probar

### Paso 1: Configurar SIFEN (si aún no lo hiciste)

```powershell
.\configurar-sifen.ps1
```

Esto configura:
- RUC de tu empresa
- Razón social
- Número de timbrado
- Punto de expedición

### Paso 2: Crear Factura y Generar XML

```powershell
# Login
$session = $null
$login = Invoke-RestMethod -Uri "http://localhost:3001/auth/login" `
    -Method Post `
    -Headers @{"Content-Type"="application/json"} `
    -Body '{"email":"admin@demo.com","password":"admin123"}' `
    -SessionVariable session

# Crear factura
$newInvoice = Invoke-RestMethod -Uri "http://localhost:3001/invoices" `
    -Method Post `
    -WebSession $session `
    -Headers @{"Content-Type"="application/json"} `
    -Body (@{
        customerName = "Juan Pérez"
        customerDoc = "12345678-9"
        currency = "PYG"
        items = @(
            @{
                description = "Producto de Prueba"
                qty = 2
                unitPrice = 50000
                total = 100000
            }
        )
    } | ConvertTo-Json -Depth 10)

$invoiceId = $newInvoice.data.id
Write-Host "Factura creada: $invoiceId" -ForegroundColor Green

# Generar XML SIFEN (esto crea el XML)
$xml = Invoke-RestMethod -Uri "http://localhost:3001/invoices/$invoiceId/xml" `
    -Method Post `
    -WebSession $session

Write-Host "XML generado con CDC: $($xml.data.cdc)" -ForegroundColor Cyan
```

### Paso 3: Enviar por WhatsApp con KuDE

```powershell
# Enviar por WhatsApp (ahora generará KuDE automáticamente)
$result = Invoke-RestMethod -Uri "http://localhost:3001/whatsapp-baileys/send-invoice/$invoiceId" `
    -Method Post `
    -WebSession $session `
    -Headers @{"Content-Type"="application/json"} `
    -Body (@{phoneNumber = "0981123456"} | ConvertTo-Json)

Write-Host "✅ Factura enviada!" -ForegroundColor Green
Write-Host "Tipo PDF: $($result.pdfType)" -ForegroundColor Cyan
Write-Host "CDC: $($result.cdc)" -ForegroundColor Yellow
```

**Salida esperada:**
```
✅ Factura enviada!
Tipo PDF: kude-oficial
CDC: 01800695631001001000000012024021012345678901
```

## 📱 Script Todo-en-Uno

Usa el script actualizado:

```powershell
.\enviar-factura-kude.ps1
```

Este script:
1. ✅ Hace login
2. ✅ Lista facturas disponibles
3. ✅ Te permite elegir una
4. ✅ Genera XML si no tiene
5. ✅ Genera KuDE oficial
6. ✅ Envía por WhatsApp
7. ✅ Muestra si usó KuDE oficial o PDF simple

## 🔍 Verificar el Tipo de PDF

Cuando envías una factura, la respuesta incluye:

```json
{
  "message": "Invoice sent via WhatsApp (Baileys)",
  "pdfPath": "./storage/pdf/kude_xxx.pdf",
  "phoneNumber": "595981123456@s.whatsapp.net",
  "method": "baileys",
  "pdfType": "kude-oficial",  // ← IMPORTANTE
  "cdc": "01800695631001001000000012024021012345678901"
}
```

### Tipos de PDF:

- **`kude-oficial`**: PDF generado con librería oficial SIFEN
  - Incluye QR de verificación
  - Formato aprobado
  - Válido fiscalmente

- **`simple`**: PDF básico de fallback
  - Sin QR code
  - Solo para borradores
  - No válido fiscalmente

## 📂 Archivos Importantes

### Servicios:

- **`pdf-sifen.service.ts`**: Servicio principal que decide KuDE vs Simple
  - `generateKuDE()` - Usa librería oficial
  - `generateQRCode()` - Genera QR SIFEN
  - `generateSimplePDF()` - Fallback básico
  - `generateInvoicePDF()` - Método principal (auto-decide)

### Endpoints:

- **POST /whatsapp-baileys/send-invoice/:id**
  - Lee XML si existe
  - Llama a `pdfSifenService.generateInvoicePDF()`
  - El servicio decide automáticamente KuDE vs Simple

## 🎯 Diferencias: KuDE vs PDF Simple

| Característica | KuDE Oficial | PDF Simple |
|----------------|--------------|------------|
| Librería | facturacionelectronicapy-kude | PDFKit |
| QR Code | ✅ Sí (oficial SIFEN) | ❌ No |
| Formato | ✅ Aprobado SIFEN | ❌ Básico |
| CDC visible | ✅ Sí | ⚠️ Solo texto |
| Válido fiscalmente | ✅ Sí | ❌ No |
| Requiere XML | ✅ Sí | ❌ No |
| Logo empresa | ✅ Configurable | ❌ No |
| Template | ✅ Oficial | ❌ Básico |

## 🧪 Ejemplo Completo de Prueba

```powershell
# 1. Login
$session = $null
Invoke-RestMethod -Uri "http://localhost:3001/auth/login" `
    -Method Post `
    -Headers @{"Content-Type"="application/json"} `
    -Body '{"email":"admin@demo.com","password":"admin123"}' `
    -SessionVariable session | Out-Null

# 2. Crear factura
$invoice = Invoke-RestMethod -Uri "http://localhost:3001/invoices" `
    -Method Post -WebSession $session `
    -Headers @{"Content-Type"="application/json"} `
    -Body '{"customerName":"TEST","customerDoc":"123","currency":"PYG","items":[{"description":"Test","qty":1,"unitPrice":100000,"total":100000}]}'

$id = $invoice.data.id
Write-Host "Factura creada: $id"

# 3. Generar XML SIFEN
$xml = Invoke-RestMethod -Uri "http://localhost:3001/invoices/$id/xml" `
    -Method Post -WebSession $session

Write-Host "XML generado - CDC: $($xml.data.cdc)"

# 4. Enviar con KuDE
$sent = Invoke-RestMethod -Uri "http://localhost:3001/whatsapp-baileys/send-invoice/$id" `
    -Method Post -WebSession $session `
    -Headers @{"Content-Type"="application/json"} `
    -Body '{"phoneNumber":"0981123456"}'

Write-Host "✅ ENVIADO!" -ForegroundColor Green
Write-Host "PDF Tipo: $($sent.pdfType)" -ForegroundColor Cyan
Write-Host "Archivo: $($sent.pdfPath)" -ForegroundColor White

# 5. Verificar el PDF generado
$pdfPath = $sent.pdfPath
if (Test-Path $pdfPath) {
    Write-Host "✅ PDF existe en disco" -ForegroundColor Green
    # Abrir el PDF
    Start-Process $pdfPath
} else {
    Write-Host "❌ PDF no encontrado" -ForegroundColor Red
}
```

## ⚠️ Troubleshooting

### Error: "Cannot read properties of undefined"

**Causa**: Librería kude no está instalada correctamente

**Solución**:
```bash
cd apps/api
pnpm install
```

### El PDF no tiene QR code

**Causa**: No se generó el XML SIFEN antes de enviar

**Solución**: Genera el XML primero:
```powershell
POST /invoices/:id/xml
```

### El PDF dice "simple" en lugar de "kude-oficial"

**Causa**: La factura no tiene `xmlPath` en la base de datos

**Verificar**:
```powershell
$invoice = Invoke-RestMethod -Uri "http://localhost:3001/invoices/$id" -WebSession $session
Write-Host $invoice.data.xmlPath
```

Si es `null`, genera el XML con `POST /invoices/:id/xml`

### Error: "generateKUDE is not a function"

**Causa**: Librería kude usa diferente export

**Solución**: Ya está implementado el manejo de error en `pdf-sifen.service.ts` - fallback a PDF simple

## 🎉 Próximos Pasos

- [ ] Agregar logo de empresa al KuDE
- [ ] Personalizar template del KuDE
- [ ] Validar CDC con SET antes de enviar
- [ ] Agregar opción de email además de WhatsApp
- [ ] Implementar firma digital del PDF

---

¿Listo para probar? Ejecuta:

```powershell
.\enviar-factura-kude.ps1
```
