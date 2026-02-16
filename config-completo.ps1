# Configurar SIFEN - Completo

Write-Host ""
Write-Host "Configurar SIFEN Completo" -ForegroundColor Cyan
Write-Host ""

# Login
$session = $null
Invoke-RestMethod -Uri "http://localhost:3001/auth/login" -Method Post -Headers @{"Content-Type"="application/json"} -Body '{"email":"admin@demo.com","password":"admin123"}' -SessionVariable session | Out-Null

Write-Host "Login exitoso" -ForegroundColor Green
Write-Host ""

# Configuracion completa de SIFEN
$config = @{
    params = @{
        establecimientos = @(
            @{
                codigo = "001"
                denominacion = "Casa Matriz"
                direccion = "Asuncion"
                numeroCasa = "1234"
                departamento = 11
                departamentoDescripcion = "CENTRAL"
                distrito = 1
                distritoDescripcion = "ASUNCION"
                telefono = "021-123456"
                email = "facturacion@empresa.com.py"
                puntoExpedicion = "001"
            }
        )
        contribuyente = @{
            ruc = "7407647-7"
            razonSocial = "Pablo Alcorta"
            nombreFantasia = "Pablo Alcorta"
            actividadEconomica = @(
                @{
                    codigo = "620100"
                    descripcion = "Actividades de programacion informatica"
                }
            )
            email = "pablo@ejemplo.com"
            telefono = "0981123456"
        }
        timbrado = @{
            numero = "16460987"
            establecimiento = "001"
            punto = "001"
            tipo = "1"
            fecha = "2024-01-01"
            numeroInicio = "001-001-0000001"
            numeroFin = "001-001-9999999"
        }
        fecha = (Get-Date).ToString("yyyy-MM-dd")
    }
    data = @{
        tipoDocumento = 1
        tipoImpuesto = 1
        moneda = "PYG"
        condicionAnticipo = 1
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
            telefono = ""
            celular = ""
            email = ""
        }
        factura = @{
            presencia = 1
            fechaEnvio = $null
            moneda = "PYG"
            items = @(
                @{
                    codigo = "001"
                    descripcion = ""
                    observacion = ""
                    ncm = ""
                    unidadMedida = 77
                    cantidad = 1
                    precioUnitario = 0
                    cambio = 1
                    descuento = 0
                    anticipo = 0
                    pais = "PRY"
                    paisDescripcion = "Paraguay"
                    tolerancia = 0
                    toleranciaCantidad = 0
                    toleranciaPorcentaje = 0
                    ivaTipo = 1
                    ivaBase = 0
                    iva = 10
                    lote = ""
                    vencimiento = ""
                    numeroSerie = ""
                    numeroPedido = ""
                    numeroSeguimiento = ""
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
                    cambio = 1
                }
            )
            credito = $null
        }
        items = @(
            @{
                codigo = "001"
                descripcion = ""
                unidadMedida = 77
                cantidad = 1
                precioUnitario = 0
                ivaTipo = 1
                ivaBase = 0
                iva = 10
            }
        )
    }
    options = @{
        testMode = $true
        certificatePath = ""
        certificatePassword = ""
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
    Write-Host "Ahora puedes generar XML SIFEN para tus facturas" -ForegroundColor Cyan

} catch {
    Write-Host ""
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.ErrorDetails) {
        Write-Host $_.ErrorDetails.Message -ForegroundColor Gray
    }
}

Write-Host ""
Read-Host "Presiona Enter"
