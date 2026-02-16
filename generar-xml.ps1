# Generar XML SIFEN - Debug

Write-Host ""
Write-Host "Generar XML SIFEN" -ForegroundColor Cyan
Write-Host ""

# Login
$session = $null
Invoke-RestMethod -Uri "http://localhost:3001/auth/login" -Method Post -Headers @{"Content-Type"="application/json"} -Body '{"email":"admin@demo.com","password":"admin123"}' -SessionVariable session | Out-Null

Write-Host "Login exitoso" -ForegroundColor Green
Write-Host ""

# Obtener facturas
$invoices = Invoke-RestMethod -Uri "http://localhost:3001/invoices" -WebSession $session

Write-Host "Facturas disponibles:" -ForegroundColor Yellow
$i = 1
foreach ($inv in $invoices.data) {
    Write-Host "  [$i] $($inv.customerName) - $($inv.currency) $($inv.totalAmount)" -ForegroundColor White
    Write-Host "      ID: $($inv.id)" -ForegroundColor Gray
    $i++
}

Write-Host ""
Write-Host "Elige factura (1-$($invoices.data.Count)): " -NoNewline
$choice = Read-Host
$invoice = $invoices.data[[int]$choice - 1]

Write-Host ""
Write-Host "Generando XML para: $($invoice.customerName)" -ForegroundColor Cyan
Write-Host ""

try {
    $xml = Invoke-RestMethod -Uri "http://localhost:3001/invoices/$($invoice.id)/xml" -Method Post -WebSession $session

    Write-Host "XML generado exitosamente!" -ForegroundColor Green
    Write-Host ""
    Write-Host "CDC: $($xml.data.cdc)" -ForegroundColor Yellow
    Write-Host "XML Path: $($xml.data.xmlPath)" -ForegroundColor White

} catch {
    Write-Host "Error generando XML:" -ForegroundColor Red
    Write-Host ""
    Write-Host "Mensaje: $($_.Exception.Message)" -ForegroundColor Yellow
    Write-Host ""

    if ($_.ErrorDetails.Message) {
        Write-Host "Detalles completos:" -ForegroundColor Yellow
        Write-Host $_.ErrorDetails.Message -ForegroundColor Gray
    }
}

Write-Host ""
Read-Host "Presiona Enter"
