# Configurar SIFEN - Formato Oficial

Write-Host ""
Write-Host "Configurar SIFEN (Formato Oficial)" -ForegroundColor Cyan
Write-Host ""

# Login
$session = $null
Invoke-RestMethod -Uri "http://localhost:3001/auth/login" -Method Post -Headers @{"Content-Type"="application/json"} -Body '{"email":"admin@demo.com","password":"admin123"}' -SessionVariable session | Out-Null

Write-Host "Login exitoso" -ForegroundColor Green
Write-Host ""

# Configuracion segun estructura oficial de facturacionelectronicapy-xmlgen
$config = @{
    params = @{
        version = 150
        ruc = "7407647-7"
        razonSocial = "Pablo Alcorta"
        nombreFantasia = "Pablo Alcorta"
        actividadesEconomicas = @(
            @{
                codigo = "620100"
                descripcion = "Actividades de programacion informatica"
            }
        )
        timbradoNumero = "16460987"
        timbradoFecha = "2024-01-01"
        tipoContribuyente = 2
        tipoRegimen = 8
        establecimientos = @(
            @{
                codigo = "001"
                direccion = "Asuncion"
                numeroCasa = "1234"
                complementoDireccion1 = ""
                complementoDireccion2 = ""
                departamento = 10
                departamentoDescripcion = "ALTO PARANA"
                distrito = 145
                distritoDescripcion = "CIUDAD DEL ESTE"
                ciudad = 3432
                ciudadDescripcion = "CIUDAD DEL ESTE"
                telefono = "0981123456"
                email = "pablo@ejemplo.com"
                denominacion = "Casa Matriz"
            }
        )
    }
    data = @{
        tipoDocumento = 1
        establecimiento = "001"
        punto = "001"
        numero = "0000001"
        tipoEmision = 1
        moneda = "PYG"
        condicionAnticipo = 1
        fecha = ""
        tipoImpuesto = 1
        cliente = @{
            contribuyente = $false
            ruc = ""
            razonSocial = ""
            nombreFantasia = ""
            tipoOperacion = 1
            documentoTipo = 1
            documentoNumero = ""
            nombre = ""
            direccion = "Asuncion"
            numeroCasa = "123"
            departamento = 11
            departamentoDescripcion = "CENTRAL"
            distrito = 1
            distritoDescripcion = "ASUNCION"
            ciudad = 1
            ciudadDescripcion = "ASUNCION"
            pais = "PRY"
            paisDescripcion = "Paraguay"
        }
        items = @(
            @{
                codigo = "001"
                descripcion = ""
                cantidad = 1
                precioUnitario = 0
                iva = 10
            }
        )
        factura = @{
            presencia = 1
            moneda = "PYG"
            items = @(
                @{
                    codigo = "001"
                    descripcion = ""
                    cantidad = 1
                    precioUnitario = 0
                    iva = 10
                }
            )
        }
        condicion = @{
            tipo = 1
            entregas = @(
                @{
                    tipo = 1
                    monto = "0"
                    moneda = "PYG"
                }
            )
        }
    }
    options = @{
        testMode = $true
    }
}

Write-Host "Configuracion:" -ForegroundColor Yellow
Write-Host "  RUC: 7407647-7" -ForegroundColor White
Write-Host "  Razon Social: Pablo Alcorta" -ForegroundColor White
Write-Host "  Timbrado: 16460987" -ForegroundColor White
Write-Host ""

Write-Host "Guardando..." -ForegroundColor Yellow

$body = @{
    sifenConfig = $config
}

$json = $body | ConvertTo-Json -Depth 10 -Compress

try {
    $result = Invoke-RestMethod -Uri "http://localhost:3001/company/sifen-config" -Method Put -WebSession $session -Headers @{"Content-Type"="application/json"} -Body $json -TimeoutSec 30

    Write-Host ""
    Write-Host "Configuracion SIFEN guardada exitosamente!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Ahora intenta generar XML con: .\generar-xml.ps1" -ForegroundColor Cyan

} catch {
    Write-Host ""
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.ErrorDetails) {
        Write-Host $_.ErrorDetails.Message -ForegroundColor Gray
    }
}

Write-Host ""
Read-Host "Presiona Enter"
