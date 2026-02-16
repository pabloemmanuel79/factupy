# 📱 Guía Completa - WhatsApp con Baileys

## 🎯 Implementaciones Disponibles

Tu sistema ahora tiene **DOS** formas de conectar WhatsApp:

### Opción 1: Evolution API (Docker) ⚠️ Problemas con Redis
- Endpoints: `/whatsapp/*`
- Estado: Con problemas técnicos
- No recomendado por ahora

### Opción 2: Baileys Directo ✅ RECOMENDADO
- Endpoints: `/whatsapp-baileys/*`
- Estado: Funcionando
- Más simple, sin Docker
- **Usa esta opción**

---

## 🚀 Cómo Usar Baileys (Método Recomendado)

### Paso 1: El servidor ya está corriendo

El servidor se auto-conecta a WhatsApp Baileys al iniciar. **Revisa la terminal** donde corre `pnpm dev` para ver el **código QR**.

### Paso 2: Escanear el QR

En la terminal donde corre el backend verás algo así:

```
🤖 Iniciando WhatsApp Baileys...

📱 ESCANEA ESTE QR CON TU WHATSAPP:

█████████████████████████████████
█████████████████████████████████
████ ▄▄▄▄▄ █▀█ █▄▄▀▄█ ▄▄▄▄▄ ████
████ █   █ █▀▀▀█ ▀▄ █ █   █ ████
████ █▄▄▄█ █▀ █▀▀ ▄▀█ █▄▄▄█ ████
...
```

**Abre WhatsApp en tu teléfono**:
1. WhatsApp > Dispositivos vinculados
2. Vincular un dispositivo
3. Escanea el QR de la terminal

### Paso 3: Verificar Conexión

```bash
curl http://localhost:3001/whatsapp-baileys/status \
  -b cookies.txt
```

Respuesta esperada:
```json
{
  "status": "connected",
  "isConnected": true
}
```

### Paso 4: Enviar Factura por WhatsApp

```bash
# PowerShell
$invoiceId = "9e4d9515-f465-47da-9d79-101e35a8f256"
$phoneNumber = "0981123456"  # ⚠️ CAMBIA ESTO

Invoke-RestMethod -Uri "http://localhost:3001/whatsapp-baileys/send-invoice/$invoiceId" `
    -Method Post `
    -WebSession $session `
    -Headers @{"Content-Type"="application/json"} `
    -Body (@{phoneNumber = $phoneNumber} | ConvertTo-Json)
```

**Bash/curl:**
```bash
curl -X POST http://localhost:3001/whatsapp-baileys/send-invoice/9e4d9515-f465-47da-9d79-101e35a8f256 \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"0981123456"}'
```

✅ **¡El PDF se enviará por WhatsApp automáticamente!**

---

## 📋 Todos los Endpoints de Baileys

### POST /whatsapp-baileys/connect
Conecta WhatsApp Baileys (ya se hace automáticamente al iniciar)

**Request:**
```bash
curl -X POST http://localhost:3001/whatsapp-baileys/connect \
  -b cookies.txt
```

**Response:**
```json
{
  "message": "WhatsApp Baileys conectando. Revisa la consola para el QR code.",
  "status": "connecting"
}
```

---

### GET /whatsapp-baileys/status
Verifica el estado de conexión

**Request:**
```bash
curl http://localhost:3001/whatsapp-baileys/status -b cookies.txt
```

**Response:**
```json
{
  "status": "connected",
  "isConnected": true
}
```

---

### POST /whatsapp-baileys/send-invoice/:id
Genera PDF y envía por WhatsApp

**Request:**
```bash
curl -X POST http://localhost:3001/whatsapp-baileys/send-invoice/INVOICE_ID \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"0981123456"}'
```

**Response:**
```json
{
  "message": "Invoice sent via WhatsApp (Baileys)",
  "pdfPath": "./storage/pdf/factura_xxx.pdf",
  "phoneNumber": "595981123456@s.whatsapp.net",
  "method": "baileys"
}
```

---

### POST /whatsapp-baileys/disconnect
Desconecta WhatsApp

**Request:**
```bash
curl -X POST http://localhost:3001/whatsapp-baileys/disconnect \
  -b cookies.txt
```

**Response:**
```json
{
  "message": "WhatsApp Baileys disconnected"
}
```

---

## 🎯 Flujo Completo de Prueba

### Script PowerShell Todo en Uno

```powershell
# ========================================
# PRUEBA COMPLETA CON BAILEYS
# ========================================

# 1. Login
Write-Host "`n🔐 Haciendo login..." -ForegroundColor Cyan
$session = $null
$loginResponse = Invoke-RestMethod -Uri "http://localhost:3001/auth/login" `
    -Method Post `
    -Headers @{"Content-Type"="application/json"} `
    -Body '{"email":"admin@demo.com","password":"admin123"}' `
    -SessionVariable session

Write-Host "✅ Login exitoso" -ForegroundColor Green

# 2. Verificar estado de WhatsApp Baileys
Write-Host "`n📱 Verificando WhatsApp..." -ForegroundColor Cyan
try {
    $status = Invoke-RestMethod -Uri "http://localhost:3001/whatsapp-baileys/status" `
        -WebSession $session

    if ($status.isConnected) {
        Write-Host "✅ WhatsApp ya está conectado!" -ForegroundColor Green
    } else {
        Write-Host "⚠️  WhatsApp no conectado" -ForegroundColor Yellow
        Write-Host "   Revisa la terminal del backend para ver el QR" -ForegroundColor White
        Write-Host "   Presiona Enter después de escanear..." -ForegroundColor Yellow
        Read-Host
    }
} catch {
    Write-Host "❌ Error verificando WhatsApp" -ForegroundColor Red
}

# 3. Listar facturas
Write-Host "`n📄 Obteniendo facturas..." -ForegroundColor Cyan
$invoices = Invoke-RestMethod -Uri "http://localhost:3001/invoices" `
    -WebSession $session

if ($invoices.data.Count -gt 0) {
    $invoice = $invoices.data[0]
    Write-Host "✅ Factura encontrada: $($invoice.id)" -ForegroundColor Green
    Write-Host "   Cliente: $($invoice.customerName)" -ForegroundColor White
    Write-Host "   Total: $($invoice.currency) $($invoice.totalAmount)" -ForegroundColor White

    # 4. Enviar por WhatsApp
    Write-Host "`n💬 Enviando factura por WhatsApp..." -ForegroundColor Cyan
    $phoneNumber = Read-Host "Ingresa tu número de WhatsApp (ej: 0981123456)"

    if ($phoneNumber) {
        try {
            $sent = Invoke-RestMethod -Uri "http://localhost:3001/whatsapp-baileys/send-invoice/$($invoice.id)" `
                -Method Post `
                -WebSession $session `
                -Headers @{"Content-Type"="application/json"} `
                -Body (@{phoneNumber = $phoneNumber} | ConvertTo-Json)

            Write-Host "✅ ¡FACTURA ENVIADA POR WHATSAPP!" -ForegroundColor Green
            Write-Host "   PDF: $($sent.pdfPath)" -ForegroundColor Cyan
            Write-Host "   Método: $($sent.method)" -ForegroundColor Cyan
            Write-Host "   Enviado a: $($sent.phoneNumber)" -ForegroundColor Cyan
        } catch {
            Write-Host "❌ Error enviando factura" -ForegroundColor Red
            Write-Host "   $($_.Exception.Message)" -ForegroundColor Yellow
        }
    }
} else {
    Write-Host "⚠️  No hay facturas disponibles" -ForegroundColor Yellow
    Write-Host "   Crea una factura desde el frontend: http://localhost:3000/invoices" -ForegroundColor White
}

Write-Host "`n🎉 Prueba completada!" -ForegroundColor Green
```

---

## 🔍 Troubleshooting

### No veo el QR en la terminal

1. Detén el servidor (Ctrl+C)
2. Reinicia con `pnpm dev`
3. El QR aparecerá en la terminal del backend

### WhatsApp se desconectó

```bash
# Reconectar
curl -X POST http://localhost:3001/whatsapp-baileys/connect -b cookies.txt
```

### Error "WhatsApp no está conectado"

Verifica que hayas escaneado el QR:
```bash
curl http://localhost:3001/whatsapp-baileys/status -b cookies.txt
```

Si dice `"isConnected": false`, escanea el QR nuevamente.

### No recibo el PDF en WhatsApp

1. Verifica que el número sea correcto (sin espacios)
2. Verifica que WhatsApp esté conectado
3. Revisa los logs del backend en la terminal

---

## 📁 Archivos Importantes

- **Backend Service**: `apps/api/src/services/whatsapp-baileys.service.ts`
- **Endpoints**: `apps/api/src/index.ts` (busca "WhatsApp Baileys")
- **Auth WhatsApp**: `apps/api/whatsapp-auth/` (credenciales guardadas)
- **PDFs Generados**: `apps/api/storage/pdf/`

---

## 🎯 Ventajas de Baileys vs Evolution API

| Característica | Baileys | Evolution API |
|----------------|---------|---------------|
| Instalación | Simple | Compleja (Docker) |
| Dependencias | Mínimas | Redis + PostgreSQL |
| QR Code | En terminal | Vía API |
| Estabilidad | ✅ Alta | ⚠️ Problemas con Redis |
| Producción | ⚠️ No oficial | ✅ Más robusto |
| Para MVP | ✅ Perfecto | ❌ Overkill |

---

## 🚀 Próximos Pasos

- [ ] Implementar parser de comandos (crear facturas desde WhatsApp)
- [ ] Agregar QR code al PDF
- [ ] Mejorar PDF con logo de empresa
- [ ] Implementar envío automático al crear factura
- [ ] Agregar templates de mensajes personalizables

---

## 📞 Comandos Rápidos

```bash
# Ver estado
curl http://localhost:3001/whatsapp-baileys/status -b cookies.txt

# Enviar factura
curl -X POST http://localhost:3001/whatsapp-baileys/send-invoice/ID \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"0981123456"}'

# Desconectar
curl -X POST http://localhost:3001/whatsapp-baileys/disconnect -b cookies.txt
```

---

¡Listo para usar! 🎉
