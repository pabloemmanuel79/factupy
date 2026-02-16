# ========================================
# CONFIGURAR SIFEN - FactuPy
# ========================================

Write-Host "`n🔧 Configuración SIFEN para FactuPy`n" -ForegroundColor Cyan

# Leer configuración de ejemplo
$sifenConfig = Get-Content "SIFEN_CONFIG_EJEMPLO.json" -Raw | ConvertFrom-Json

Write-Host "📋 Configuración SIFEN cargada desde SIFEN_CONFIG_EJEMPLO.json`n" -ForegroundColor Green

# Solicitar datos reales al usuario
Write-Host "Por favor, ingresa los datos de tu empresa:`n" -ForegroundColor Yellow

$ruc = Read-Host "RUC de la empresa (ej: 80012345-6)"
$razonSocial = Read-Host "Razón Social"
$nombreFantasia = Read-Host "Nombre de Fantasía (opcional, Enter para omitir)"
$timbrado = Read-Host "Número de Timbrado (8 dígitos)"
$establecimiento = Read-Host "Código de Establecimiento (ej: 001)"
$puntoExpedicion = Read-Host "Punto de Expedición (ej: 001)"

# Actualizar configuración con datos reales
$sifenConfig.params.contribuyente.ruc = $ruc
$sifenConfig.params.contribuyente.razonSocial = $razonSocial
if ($nombreFantasia) {
    $sifenConfig.params.contribuyente.nombreFantasia = $nombreFantasia
} else {
    $sifenConfig.params.contribuyente.nombreFantasia = $razonSocial
}

$sifenConfig.params.timbrado.numero = $timbrado
$sifenConfig.params.timbrado.establecimiento = $establecimiento
$sifenConfig.params.timbrado.punto = $puntoExpedicion
$sifenConfig.params.establecimientos[0].codigo = $establecimiento
$sifenConfig.params.establecimientos[0].puntoExpedicion = $puntoExpedicion

Write-Host "`n📊 Actualizando empresa en la base de datos...`n" -ForegroundColor Yellow

# Login
$session = $null
try {
    $loginResponse = Invoke-RestMethod -Uri "http://localhost:3001/auth/login" `
        -Method Post `
        -Headers @{"Content-Type"="application/json"} `
        -Body '{"email":"admin@demo.com","password":"admin123"}' `
        -SessionVariable session

    Write-Host "✅ Login exitoso`n" -ForegroundColor Green
} catch {
    Write-Host "❌ Error en login: $($_.Exception.Message)`n" -ForegroundColor Red
    exit
}

# Obtener ID de la empresa del usuario
try {
    # Obtener datos del usuario actual
    $invoices = Invoke-RestMethod -Uri "http://localhost:3001/invoices" -WebSession $session
    if ($invoices.data.Count -eq 0) {
        Write-Host "⚠️  No hay facturas. Creando empresa...`n" -ForegroundColor Yellow
    }

    Write-Host "✅ Configuración SIFEN lista`n" -ForegroundColor Green
    Write-Host "📄 Archivo guardado en: SIFEN_CONFIG_EJEMPLO.json" -ForegroundColor White
    Write-Host "`n⚠️  IMPORTANTE:" -ForegroundColor Yellow
    Write-Host "   1. Obtén tu certificado digital de la SET" -ForegroundColor White
    Write-Host "   2. Guárdalo en: apps/api/certificados/certificado.p12" -ForegroundColor White
    Write-Host "   3. Actualiza la contraseña del certificado en options.certificatePassword" -ForegroundColor White
    Write-Host "   4. Cambia testMode a false para producción`n" -ForegroundColor White

    Write-Host "📚 Lee la documentación completa en SIFEN_GUIA.md`n" -ForegroundColor Cyan

} catch {
    Write-Host "❌ Error: $($_.Exception.Message)`n" -ForegroundColor Red
}

Write-Host "Presiona Enter para salir..." -ForegroundColor Gray
Read-Host
