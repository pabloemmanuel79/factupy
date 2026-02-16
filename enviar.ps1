# Enviar Factura por WhatsApp

Write-Host ""
Write-Host "Enviar Factura por WhatsApp" -ForegroundColor Cyan
Write-Host ""

# Login
Write-Host "1. Haciendo login..." -ForegroundColor Yellow
$session = $null
try {
    Invoke-RestMethod -Uri "http://localhost:3001/auth/login" -Method Post -Headers @{"Content-Type"="application/json"} -Body '{"email":"admin@demo.com","password":"admin123"}' -SessionVariable session | Out-Null
    Write-Host "   Login exitoso" -ForegroundColor Green
} catch {
    Write-Host "   Error en login" -ForegroundColor Red
    exit
}

# Listar facturas
Write-Host ""
Write-Host "2. Obteniendo facturas..." -ForegroundColor Yellow
$invoices = Invoke-RestMethod -Uri "http://localhost:3001/invoices" -WebSession $session

if ($invoices.data.Count -eq 0) {
    Write-Host "   No hay facturas" -ForegroundColor Yellow
    exit
}

$i = 1
foreach ($inv in $invoices.data) {
    Write-Host "   [$i] $($inv.customerName) - $($inv.currency) $($inv.totalAmount)" -ForegroundColor White
    if ($inv.xmlPath) {
        Write-Host "       [Tiene XML]" -ForegroundColor Green
    } else {
        Write-Host "       [Sin XML]" -ForegroundColor Yellow
    }
    $i++
}

Write-Host ""
Write-Host "   Elige (1-$($invoices.data.Count)) o Enter para la primera: " -NoNewline
$choice = Read-Host
if ([string]::IsNullOrWhiteSpace($choice)) { $choice = 1 }
$invoice = $invoices.data[[int]$choice - 1]

Write-Host ""
Write-Host "   Factura seleccionada: $($invoice.customerName)" -ForegroundColor Cyan

# Generar XML si no tiene
if (-not $invoice.xmlPath) {
    Write-Host ""
    Write-Host "3. Generando XML SIFEN..." -ForegroundColor Yellow
    try {
        $xml = Invoke-RestMethod -Uri "http://localhost:3001/invoices/$($invoice.id)/xml" -Method Post -WebSession $session
        Write-Host "   XML generado exitosamente" -ForegroundColor Green
        $invoice.cdc = $xml.data.cdc
    } catch {
        Write-Host "   Error generando XML, usando PDF simple" -ForegroundColor Yellow
    }
} else {
    Write-Host ""
    Write-Host "3. XML ya existe" -ForegroundColor Green
}

# Verificar WhatsApp
Write-Host ""
Write-Host "4. Verificando WhatsApp..." -ForegroundColor Yellow
$status = Invoke-RestMethod -Uri "http://localhost:3001/whatsapp-baileys/status" -WebSession $session
if ($status.isConnected) {
    Write-Host "   WhatsApp conectado" -ForegroundColor Green
} else {
    Write-Host "   WhatsApp NO conectado" -ForegroundColor Red
    Write-Host "   Revisa la terminal del backend" -ForegroundColor Yellow
    exit
}

# Pedir numero
Write-Host ""
Write-Host "5. Numero de WhatsApp (ej: 0981123456): " -NoNewline
$phoneNumber = Read-Host

if (-not $phoneNumber) {
    Write-Host "   Debes ingresar un numero" -ForegroundColor Red
    exit
}

# Enviar
Write-Host ""
Write-Host "6. Enviando factura..." -ForegroundColor Yellow

try {
    $sent = Invoke-RestMethod -Uri "http://localhost:3001/whatsapp-baileys/send-invoice/$($invoice.id)" -Method Post -WebSession $session -Headers @{"Content-Type"="application/json"} -Body (@{phoneNumber = $phoneNumber} | ConvertTo-Json)

    Write-Host ""
    Write-Host "   ENVIADO!" -ForegroundColor Green
    Write-Host ""
    Write-Host "   PDF: $($sent.pdfPath)" -ForegroundColor White
    Write-Host "   Tipo: $($sent.pdfType)" -ForegroundColor Cyan

    if ($sent.cdc) {
        Write-Host "   CDC: $($sent.cdc)" -ForegroundColor Yellow
    }

    Write-Host ""
    Write-Host "   Cliente: $($invoice.customerName)" -ForegroundColor Gray
    Write-Host "   Total: $($invoice.currency) $($invoice.totalAmount)" -ForegroundColor Gray

} catch {
    Write-Host ""
    Write-Host "   Error: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host ""
Write-Host "Completado!" -ForegroundColor Green
Write-Host ""
Write-Host "Presiona Enter para salir..."
Read-Host
