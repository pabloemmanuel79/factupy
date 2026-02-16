# ========================================
# ENVIAR FACTURA CON KUDE OFICIAL - FactuPy
# ========================================

Write-Host "`n📱 FactuPy - Enviar Factura con KuDE Oficial`n" -ForegroundColor Cyan

# 1. Login
Write-Host "1️⃣  Haciendo login..." -ForegroundColor Yellow
$session = $null
try {
    $loginResponse = Invoke-RestMethod -Uri "http://localhost:3001/auth/login" `
        -Method Post `
        -Headers @{"Content-Type"="application/json"} `
        -Body '{"email":"admin@demo.com","password":"admin123"}' `
        -SessionVariable session
    Write-Host "   ✅ Login exitoso`n" -ForegroundColor Green
} catch {
    Write-Host "   ❌ Error en login: $($_.Exception.Message)`n" -ForegroundColor Red
    exit
}

# 2. Listar facturas disponibles
Write-Host "2️⃣  Obteniendo facturas disponibles...`n" -ForegroundColor Yellow
try {
    $invoices = Invoke-RestMethod -Uri "http://localhost:3001/invoices" -WebSession $session

    if ($invoices.data.Count -eq 0) {
        Write-Host "   ⚠️  No hay facturas disponibles`n" -ForegroundColor Yellow
        Write-Host "   Crea una factura desde: http://localhost:3000/invoices`n" -ForegroundColor White
        exit
    }

    Write-Host "   ✅ Facturas encontradas: $($invoices.data.Count)`n" -ForegroundColor Green

    # Mostrar lista de facturas con estado XML
    $i = 1
    foreach ($inv in $invoices.data) {
        $hasXML = if ($inv.xmlPath) { "✅ XML" } else { "⚠️ Sin XML" }
        $hasCDC = if ($inv.cdc) { "CDC: $($inv.cdc.Substring(0,20))..." } else { "Sin CDC" }
        $statusColor = if ($inv.xmlPath) { "Green" } else { "Yellow" }

        Write-Host "   [$i] Cliente: $($inv.customerName)" -ForegroundColor White
        Write-Host "       Total: $($inv.currency) $($inv.totalAmount)" -ForegroundColor Gray
        Write-Host "       $hasXML - $hasCDC" -ForegroundColor $statusColor
        Write-Host "       ID: $($inv.id)" -ForegroundColor DarkGray
        Write-Host ""
        $i++
    }

    # Permitir elegir factura
    Write-Host "   Elige una factura (1-$($invoices.data.Count)) o Enter para usar la primera: " -ForegroundColor Cyan -NoNewline
    $choice = Read-Host

    if ([string]::IsNullOrWhiteSpace($choice)) {
        $choice = 1
    }

    $selectedIndex = [int]$choice - 1
    if ($selectedIndex -lt 0 -or $selectedIndex -ge $invoices.data.Count) {
        Write-Host "`n   ❌ Selección inválida`n" -ForegroundColor Red
        exit
    }

    $invoice = $invoices.data[$selectedIndex]
    Write-Host "`n   📄 Usando factura: $($invoice.customerName) - $($invoice.currency) $($invoice.totalAmount)`n" -ForegroundColor Cyan

} catch {
    Write-Host "   ❌ Error obteniendo facturas: $($_.Exception.Message)`n" -ForegroundColor Red
    exit
}

# 3. Generar XML SIFEN si no tiene
if (-not $invoice.xmlPath) {
    Write-Host "3️⃣  Generando XML SIFEN..." -ForegroundColor Yellow
    try {
        $xmlResult = Invoke-RestMethod -Uri "http://localhost:3001/invoices/$($invoice.id)/xml" `
            -Method Post `
            -WebSession $session

        Write-Host "   ✅ XML generado exitosamente!" -ForegroundColor Green
        Write-Host "   CDC: $($xmlResult.data.cdc)" -ForegroundColor Cyan
        Write-Host "   Archivo: $($xmlResult.data.xmlPath)`n" -ForegroundColor Gray

        # Actualizar invoice con el CDC
        $invoice.xmlPath = $xmlResult.data.xmlPath
        $invoice.cdc = $xmlResult.data.cdc
    } catch {
        Write-Host "   ⚠️  Error generando XML: $($_.Exception.Message)" -ForegroundColor Yellow
        Write-Host "   Continuando con PDF simple...`n" -ForegroundColor Yellow
    }
} else {
    Write-Host "3️⃣  XML SIFEN ya existe" -ForegroundColor Green
    Write-Host "   CDC: $($invoice.cdc)" -ForegroundColor Cyan
    Write-Host "   ✅ Se generará KuDE oficial`n" -ForegroundColor Green
}

# 4. Verificar estado de WhatsApp
Write-Host "4️⃣  Verificando WhatsApp...`n" -ForegroundColor Yellow
try {
    $status = Invoke-RestMethod -Uri "http://localhost:3001/whatsapp-baileys/status" -WebSession $session

    if ($status.isConnected) {
        Write-Host "   ✅ WhatsApp está conectado!`n" -ForegroundColor Green
    } else {
        Write-Host "   ❌ WhatsApp NO está conectado" -ForegroundColor Red
        Write-Host "   Revisa la terminal del backend para el QR code" -ForegroundColor Yellow
        Write-Host "   O visita: http://localhost:3001/whatsapp-baileys/qr`n" -ForegroundColor Yellow
        exit
    }
} catch {
    Write-Host "   ⚠️  No se pudo verificar WhatsApp" -ForegroundColor Yellow
    Write-Host "   Continuando de todos modos...`n" -ForegroundColor Gray
}

# 5. Pedir número de teléfono
Write-Host "5️⃣  Ingresa el número de WhatsApp:" -ForegroundColor Yellow
Write-Host "   Ejemplos: 0981123456 o 595981123456`n" -ForegroundColor Gray
$phoneNumber = Read-Host "   Número"

if (-not $phoneNumber) {
    Write-Host "`n   ❌ Debes ingresar un número`n" -ForegroundColor Red
    exit
}

# 6. Enviar factura por WhatsApp (con KuDE si tiene XML)
Write-Host "`n6️⃣  Enviando factura por WhatsApp..." -ForegroundColor Yellow

if ($invoice.xmlPath) {
    Write-Host "   📄 Generando KuDE oficial..." -ForegroundColor Cyan
} else {
    Write-Host "   📄 Generando PDF simple..." -ForegroundColor Yellow
}

try {
    $sent = Invoke-RestMethod -Uri "http://localhost:3001/whatsapp-baileys/send-invoice/$($invoice.id)" `
        -Method Post `
        -WebSession $session `
        -Headers @{"Content-Type"="application/json"} `
        -Body (@{phoneNumber = $phoneNumber} | ConvertTo-Json)

    Write-Host "`n   ✅ ¡FACTURA ENVIADA POR WHATSAPP!" -ForegroundColor Green
    Write-Host ""

    # Mostrar tipo de PDF generado
    if ($sent.pdfType -eq "kude-oficial") {
        Write-Host "   🎉 KUDE OFICIAL GENERADO" -ForegroundColor Green
        Write-Host "   ✅ QR code incluido" -ForegroundColor Green
        Write-Host "   ✅ Formato aprobado SIFEN" -ForegroundColor Green
    } else {
        Write-Host "   ℹ️  PDF Simple generado" -ForegroundColor Yellow
        Write-Host "   ⚠️  Sin QR code (falta XML SIFEN)" -ForegroundColor Yellow
    }

    Write-Host ""
    Write-Host "   📱 Revisa tu WhatsApp" -ForegroundColor Cyan
    Write-Host "   📄 PDF generado: $($sent.pdfPath)" -ForegroundColor White
    Write-Host "   📞 Enviado a: $($sent.phoneNumber)" -ForegroundColor White
    $pdfTypeColor = if ($sent.pdfType -eq "kude-oficial") { "Green" } else { "Yellow" }
    Write-Host "   📋 Tipo: $($sent.pdfType)" -ForegroundColor $pdfTypeColor

    if ($sent.cdc) {
        Write-Host "   🔐 CDC: $($sent.cdc)" -ForegroundColor Cyan
    }

    Write-Host ""
    Write-Host "   Cliente: $($invoice.customerName)" -ForegroundColor Gray
    Write-Host "   Total: $($invoice.currency) $($invoice.totalAmount)" -ForegroundColor Gray

    # Ofrecer abrir el PDF
    Write-Host "`n   ¿Quieres abrir el PDF generado? (S/N): " -ForegroundColor Cyan -NoNewline
    $openPDF = Read-Host

    if ($openPDF -eq "S" -or $openPDF -eq "s") {
        if (Test-Path $sent.pdfPath) {
            Start-Process $sent.pdfPath
            Write-Host "   ✅ Abriendo PDF..." -ForegroundColor Green
        } else {
            Write-Host "   ⚠️  Archivo no encontrado: $($sent.pdfPath)" -ForegroundColor Yellow
        }
    }

} catch {
    Write-Host "`n   ❌ Error enviando factura:" -ForegroundColor Red
    Write-Host "   $($_.Exception.Message)`n" -ForegroundColor Yellow

    # Mostrar detalles adicionales si hay
    if ($_.ErrorDetails.Message) {
        Write-Host "   Detalles: $($_.ErrorDetails.Message)" -ForegroundColor DarkGray
    }
}

Write-Host "`n🎉 Proceso completado!`n" -ForegroundColor Green

# Resumen
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor DarkGray
Write-Host "RESUMEN:" -ForegroundColor White
Write-Host "  • Factura: $($invoice.id.Substring(0,8))..." -ForegroundColor Gray
Write-Host "  • Cliente: $($invoice.customerName)" -ForegroundColor Gray
Write-Host "  • Total: $($invoice.currency) $($invoice.totalAmount)" -ForegroundColor Gray
if ($sent) {
    $summaryColor = if ($sent.pdfType -eq "kude-oficial") { "Green" } else { "Yellow" }
    Write-Host "  • PDF: $($sent.pdfType)" -ForegroundColor $summaryColor
}
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor DarkGray

Write-Host "`nPresiona Enter para salir..." -ForegroundColor Gray
Read-Host
