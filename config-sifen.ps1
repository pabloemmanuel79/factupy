# Configurar SIFEN

Write-Host ""
Write-Host "Configurar SIFEN" -ForegroundColor Cyan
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

# Pedir datos
Write-Host ""
Write-Host "2. Ingresa los datos de tu empresa:" -ForegroundColor Yellow
Write-Host ""

Write-Host "RUC (con digito verificador, ej: 80069563-1): " -NoNewline
$ruc = Read-Host

Write-Host "Razon Social (nombre de la empresa): " -NoNewline
$razonSocial = Read-Host

Write-Host "Numero de Timbrado (obtenido de SET/Marangatu): " -NoNewline
$timbrado = Read-Host

Write-Host "Establecimiento (ej: 001): " -NoNewline
$establecimiento = Read-Host
if ([string]::IsNullOrWhiteSpace($establecimiento)) { $establecimiento = "001" }

Write-Host "Punto de Expedicion (ej: 001): " -NoNewline
$puntoExpedicion = Read-Host
if ([string]::IsNullOrWhiteSpace($puntoExpedicion)) { $puntoExpedicion = "001" }

# Crear configuracion
$config = @{
    params = @{
        version = 150
        tipoDocumento = 1
        establecimiento = $establecimiento
        punto = $puntoExpedicion
        numero = 1
        tipoEmision = 1
    }
    data = @{
        ruc = $ruc
        razonSocial = $razonSocial
        nombreFantasia = $razonSocial
        actividadEconomica = @(
            @{
                codigo = "620100"
                descripcion = "Actividades de programacion informatica"
            }
        )
        timbrado = @{
            numero = $timbrado
            fechaInicio = (Get-Date).ToString("yyyy-MM-dd")
            fechaFin = (Get-Date).AddYears(1).ToString("yyyy-MM-dd")
        }
        establecimientos = @(
            @{
                codigo = $establecimiento
                direccion = "Asuncion"
                departamento = 11
                distrito = 1
            }
        )
    }
    options = @{
        certificadoPath = ""
        certificadoPassword = ""
        ambiente = "test"
    }
}

# Enviar configuracion
Write-Host ""
Write-Host "3. Guardando configuracion..." -ForegroundColor Yellow

try {
    $result = Invoke-RestMethod -Uri "http://localhost:3001/company/sifen-config" -Method Put -WebSession $session -Headers @{"Content-Type"="application/json"} -Body ($config | ConvertTo-Json -Depth 10)

    Write-Host ""
    Write-Host "   Configuracion guardada exitosamente!" -ForegroundColor Green
    Write-Host ""
    Write-Host "   RUC: $ruc" -ForegroundColor White
    Write-Host "   Razon Social: $razonSocial" -ForegroundColor White
    Write-Host "   Timbrado: $timbrado" -ForegroundColor White
    Write-Host "   Establecimiento: $establecimiento" -ForegroundColor White
    Write-Host "   Punto: $puntoExpedicion" -ForegroundColor White

} catch {
    Write-Host ""
    Write-Host "   Error: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host ""
Write-Host "Completado!" -ForegroundColor Green
Write-Host ""
Write-Host "Ahora puedes generar XML SIFEN para tus facturas" -ForegroundColor Cyan
Write-Host ""
Write-Host "Presiona Enter para salir..."
Read-Host
