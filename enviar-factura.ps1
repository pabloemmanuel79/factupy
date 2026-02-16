# Enviar Factura por WhatsApp con KuDE

Write-Host "`n📱 Enviar Factura por WhatsApp`n" -ForegroundColor Cyan

# 1. Login
Write-Host "1. Haciendo login..." -ForegroundColor Yellow
$session = $null
try {
    Invoke-RestMethod -Uri "http://localhost:3001/auth/login" `
        -Method Post `
        -Headers @{"Content-Type"="application/json"} `
        -Body '{"email":"admin@demo.com","password":"admin123"}' `
        -SessionVariable session | Out-Null
    Write-Host "   ✅ Login exitoso`n" -ForegroundColor Green
} catch {
    Write-Host "   ❌ Error: $($_.Exception.Message)`n" -ForegroundColor Red
    exit
}

# 2. Listar facturas
Write-Host "2. Obteniendo facturas...`n" -ForegroundColor Yellow
try {
    $invoices = Invoke-RestMethod -Uri "http://localhost:3001/invoices" -WebSession $session

    if ($invoices.data.Count -eq 0) {
        Write-Host "   ⚠️  No hay facturas`n" -ForegroundColor Yellow
        exit
    }

    $i = 1
    foreach ($inv in $invoices.data) {
        Write-Host "   [$i] $($inv.customerName) - $($inv.currency) $($inv.totalAmount)" -ForegroundColor White
        if ($inv.xmlPath) {
            Write-Host "       ✅ Tiene XML" -ForegroundColor Green
        } else {
            Write-Host "       ⚠️  Sin XML" -ForegroundColor Yellow
        }
        Write-Host ""
        $i++
    }

    Write-Host "   Elige (1-$($invoices.data.Count)) o Enter para la primera: " -NoNewline
    $choice = Read-Host
    if ([string]::IsNullOrWhiteSpace($choice)) { $choice = 1 }
    $invoice = $invoices.data[[int]$choice - 1]

    Write-Host "`n   Factura: $($invoice.customerName)`n" -ForegroundColor Cyan

} catch {
    Write-Host "   ❌ Error: $($_.Exception.Message)`n" -ForegroundColor Red
    exit
}

# 3. Generar XML si no tiene
if (-not $invoice.xmlPath) {
    Write-Host "3. Generando XML SIFEN..." -ForegroundColor Yellow
    try {
        $xml = Invoke-RestMethod -Uri "http://localhost:3001/invoices/$($invoice.id)/xml" `
            -Method Post -WebSession $session
        Write-Host "   ✅ XML generado`n" -ForegroundColor Green
        $invoice.xmlPath = $xml.data.xmlPath
        $invoice.cdc = $xml.data.cdc
    } catch {
        Write-Host "   ⚠️  Error: $($_.Exception.Message)" -ForegroundColor Yellow
        Write-Host "   Continuando con PDF simple...`n" -ForegroundColor Gray
    }
} else {
    Write-Host "3. XML ya existe ✅`n" -ForegroundColor Green
}

# 4. Verificar WhatsApp
Write-Host "4. Verificando WhatsApp..." -ForegroundColor Yellow
try {
    $status = Invoke-RestMethod -Uri "http://localhost:3001/whatsapp-baileys/status" -WebSession $session
    if ($status.isConnected) {
        Write-Host "   ✅ WhatsApp conectado`n" -ForegroundColor Green
    } else {
        Write-Host "   ❌ WhatsApp NO conectado`n" -ForegroundColor Red
        Write-Host "   Revisa la terminal del backend`n" -ForegroundColor Yellow
        exit
    }
} catch {
    Write-Host "   ⚠️  No se pudo verificar`n" -ForegroundColor Yellow
}

# 5. Pedir número
Write-Host "5. Número de WhatsApp (ej: 0981123456): " -NoNewline
$phoneNumber = Read-Host

if (-not $phoneNumber) {
    Write-Host "`n   ❌ Debes ingresar un número`n" -ForegroundColor Red
    exit
}

# 6. Enviar
Write-Host "`n6. Enviando factura..." -ForegroundColor Yellow

try {
    $sent = Invoke-RestMethod -Uri "http://localhost:3001/whatsapp-baileys/send-invoice/$($invoice.id)" `
        -Method Post `
        -WebSession $session `
        -Headers @{"Content-Type"="application/json"} `
        -Body (@{phoneNumber = $phoneNumber} | ConvertTo-Json)

    Write-Host "`n   ✅ ¡ENVIADO!" -ForegroundColor Green
    Write-Host "`n   📱 Revisa tu WhatsApp" -ForegroundColor Cyan
    Write-Host "   📄 PDF: $($sent.pdfPath)" -ForegroundColor White

    if ($sent.pdfType -eq "kude-oficial") {
        Write-Host "   📋 Tipo: $($sent.pdfType)" -ForegroundColor Green
    } else {
        Write-Host "   📋 Tipo: $($sent.pdfType)" -ForegroundColor Yellow
    }

    if ($sent.cdc) {
        Write-Host "   🔐 CDC: $($sent.cdc)" -ForegroundColor Cyan
    }

    Write-Host "`n   Cliente: $($invoice.customerName)" -ForegroundColor Gray
    Write-Host "   Total: $($invoice.currency) $($invoice.totalAmount)" -ForegroundColor Gray

} catch {
    Write-Host "`n   ❌ Error: $($_.Exception.Message)`n" -ForegroundColor Red
}

Write-Host "`n🎉 Completado!`n" -ForegroundColor Green
Write-Host "Presiona Enter..." -ForegroundColor Gray
Read-Host
