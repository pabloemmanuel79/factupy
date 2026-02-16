# 🧪 Script de Prueba - WhatsApp + Facturación

## Estado Actual del Sistema
- ✅ Backend: http://localhost:3001
- ✅ Frontend: http://localhost:3000
- ✅ Evolution API: http://localhost:8080
- ✅ Base de datos con datos de prueba

## Prueba Paso a Paso

### 1. Login en el Sistema

**Opción A: Usar el Frontend**
1. Abre tu navegador: http://localhost:3000
2. Haz clic en "Login"
3. Credenciales:
   - Email: `admin@demo.com`
   - Password: `admin123`

**Opción B: Obtener token por API**
```bash
curl -X POST http://localhost:3001/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@demo.com\",\"password\":\"admin123\"}" \
  -c cookies.txt
```

Guarda el token que recibes en la cookie para los siguientes pasos.

---

### 2. Conectar WhatsApp

```bash
# PowerShell
$headers = @{
    "Content-Type" = "application/json"
    "Cookie" = "token=TU_TOKEN_AQUI"
}

Invoke-RestMethod -Uri "http://localhost:3001/whatsapp/connect" `
    -Method Post `
    -Headers $headers
```

**O usando curl:**
```bash
curl -X POST http://localhost:3001/whatsapp/connect \
  -b cookies.txt
```

**Respuesta esperada:**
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

---

### 3. Escanear el Código QR

**Método 1: Ver QR en el navegador**
1. Copia el valor completo de `qrCode` (empieza con `data:image/png;base64,`)
2. Pégalo en la barra de direcciones de tu navegador
3. Presiona Enter y verás el código QR

**Método 2: Guardar como archivo**
Si usaste PowerShell, puedes guardar el QR:
```powershell
$response = Invoke-RestMethod -Uri "http://localhost:3001/whatsapp/connect" -Method Post -Headers $headers
$response.qrCode | Set-Content qr.txt
# Ahora abre qr.txt y copia el contenido en el navegador
```

**Escanear:**
1. Abre WhatsApp en tu teléfono
2. Ve a **Dispositivos vinculados**
3. Toca **Vincular un dispositivo**
4. Escanea el código QR

---

### 4. Verificar Conexión

```bash
curl http://localhost:3001/whatsapp/status -b cookies.txt
```

**Respuesta esperada:**
```json
{
  "status": "open"
}
```

✅ Si dice `"open"`, estás conectado correctamente!

---

### 5. Crear una Factura

**Opción A: En el Frontend**
1. Ve a http://localhost:3000/invoices
2. Llena el formulario:
   - Cliente: Juan Pérez
   - RUC/CI: 1234567-8
   - Moneda: PYG
   - Descripción: Cemento Portland 50kg
   - Cantidad: 10
   - Precio Unitario: 50000
3. Clic en "Create Invoice"

**Opción B: Por API**
```bash
curl -X POST http://localhost:3001/invoices \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d "{
    \"customerName\": \"Juan Pérez\",
    \"customerDoc\": \"1234567-8\",
    \"currency\": \"PYG\",
    \"item\": {
      \"description\": \"Cemento Portland 50kg\",
      \"qty\": 10,
      \"unitPrice\": 50000
    }
  }"
```

**Guarda el `id` de la factura** de la respuesta para el siguiente paso.

---

### 6. Enviar Factura por WhatsApp 🚀

```bash
# Reemplaza INVOICE_ID con el ID que guardaste
# Reemplaza 0981123456 con tu número de WhatsApp

curl -X POST http://localhost:3001/whatsapp/send-invoice/INVOICE_ID \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d "{\"phoneNumber\": \"0981123456\"}"
```

**PowerShell:**
```powershell
$invoiceId = "TU-INVOICE-ID-AQUI"
$body = @{
    phoneNumber = "0981123456"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:3001/whatsapp/send-invoice/$invoiceId" `
    -Method Post `
    -Headers $headers `
    -Body $body
```

**Respuesta esperada:**
```json
{
  "message": "Invoice sent via WhatsApp",
  "pdfPath": "./storage/pdf/factura_xxxx.pdf",
  "phoneNumber": "595981123456@s.whatsapp.net"
}
```

✅ **¡Revisa tu WhatsApp!** Deberías recibir el PDF de la factura.

---

## 🎯 Comandos Rápidos (PowerShell)

Copia y pega esto en PowerShell para probar todo el flujo:

```powershell
# 1. Login
$loginResponse = Invoke-RestMethod -Uri "http://localhost:3001/auth/login" `
    -Method Post `
    -Headers @{"Content-Type"="application/json"} `
    -Body '{"email":"admin@demo.com","password":"admin123"}' `
    -SessionVariable session

Write-Host "✅ Login exitoso" -ForegroundColor Green

# 2. Crear factura
$invoiceBody = @{
    customerName = "Cliente de Prueba"
    customerDoc = "12345678"
    currency = "PYG"
    item = @{
        description = "Producto de Prueba"
        qty = 5
        unitPrice = 100000
    }
} | ConvertTo-Json

$invoice = Invoke-RestMethod -Uri "http://localhost:3001/invoices" `
    -Method Post `
    -WebSession $session `
    -Headers @{"Content-Type"="application/json"} `
    -Body $invoiceBody

Write-Host "✅ Factura creada: $($invoice.data.id)" -ForegroundColor Green

# 3. Conectar WhatsApp (ejecutar solo una vez)
# $whatsapp = Invoke-RestMethod -Uri "http://localhost:3001/whatsapp/connect" -Method Post -WebSession $session
# Write-Host "📱 Escanea el QR: $($whatsapp.qrCode)" -ForegroundColor Yellow

# 4. Verificar estado
$status = Invoke-RestMethod -Uri "http://localhost:3001/whatsapp/status" -WebSession $session
Write-Host "📱 Estado WhatsApp: $($status.status)" -ForegroundColor Cyan

# 5. Enviar por WhatsApp (reemplaza con tu número)
$sendBody = @{
    phoneNumber = "0981123456"  # ⚠️ CAMBIA ESTO
} | ConvertTo-Json

$sent = Invoke-RestMethod -Uri "http://localhost:3001/whatsapp/send-invoice/$($invoice.data.id)" `
    -Method Post `
    -WebSession $session `
    -Headers @{"Content-Type"="application/json"} `
    -Body $sendBody

Write-Host "✅ Factura enviada por WhatsApp!" -ForegroundColor Green
```

---

## 🔍 Troubleshooting

### WhatsApp no se conecta
```bash
# Ver logs de Evolution API
docker logs facturacion-evolution --tail 50

# Reiniciar Evolution API
docker restart facturacion-evolution
```

### Error "Invalid credentials"
Verifica que estés usando:
- Email: `admin@demo.com`
- Password: `admin123`

### No recibo el PDF por WhatsApp
1. Verifica que WhatsApp esté conectado: `curl http://localhost:3001/whatsapp/status -b cookies.txt`
2. Verifica el número de teléfono (debe incluir código de área sin 0 inicial)
3. Revisa los logs del backend en la terminal donde corre `pnpm dev`

---

## 📊 Ver Facturas

**Frontend:** http://localhost:3000/invoices

**API:**
```bash
curl http://localhost:3001/invoices -b cookies.txt
```

---

## 🛑 Detener el Sistema

```bash
# Detener backend y frontend
# Presiona Ctrl+C en la terminal donde corre pnpm dev

# Detener contenedores Docker
cd infra
docker-compose down
```
