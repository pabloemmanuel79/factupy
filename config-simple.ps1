# Configurar SIFEN - Simple

Write-Host ""
Write-Host "Configurar SIFEN" -ForegroundColor Cyan
Write-Host ""

# Login
$session = $null
Invoke-RestMethod -Uri "http://localhost:3001/auth/login" -Method Post -Headers @{"Content-Type"="application/json"} -Body '{"email":"admin@demo.com","password":"admin123"}' -SessionVariable session | Out-Null

Write-Host "Login exitoso" -ForegroundColor Green
Write-Host ""

# Datos
$ruc = "7407647-7"
$razonSocial = "Pablo Alcorta"
$timbrado = "16460987"

Write-Host "RUC: $ruc" -ForegroundColor White
Write-Host "Razon Social: $razonSocial" -ForegroundColor White
Write-Host "Timbrado: $timbrado" -ForegroundColor White
Write-Host ""

# Config minima
$config = @{
    params = @{
        version = 150
        tipoDocumento = 1
        establecimiento = "001"
        punto = "001"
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
                descripcion = "Programacion informatica"
            }
        )
        timbrado = @{
            numero = $timbrado
            fechaInicio = "2024-01-01"
            fechaFin = "2025-12-31"
        }
        establecimientos = @(
            @{
                codigo = "001"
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

Write-Host "Guardando..." -ForegroundColor Yellow

# El endpoint espera { sifenConfig: {...} }
$body = @{
    sifenConfig = $config
}

$json = $body | ConvertTo-Json -Depth 10 -Compress

try {
    $result = Invoke-RestMethod -Uri "http://localhost:3001/company/sifen-config" -Method Put -WebSession $session -Headers @{"Content-Type"="application/json"} -Body $json -TimeoutSec 30

    Write-Host "Configuracion guardada!" -ForegroundColor Green

} catch {
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host ""
    Write-Host "Detalles adicionales:" -ForegroundColor Yellow
    if ($_.ErrorDetails) {
        Write-Host $_.ErrorDetails.Message -ForegroundColor Gray
    }
}

Write-Host ""
Read-Host "Presiona Enter"
