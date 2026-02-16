# 📘 Guía Completa - Integración SIFEN Paraguay

## 🎯 ¿Qué es SIFEN?

SIFEN (Sistema Integrado de Facturación Electrónica Nacional) es el sistema obligatorio de la SET Paraguay para emitir facturas electrónicas.

---

## ✅ Tu Sistema Ya Tiene

- ✅ Librería `facturacionelectronicapy-xmlgen` (v1.0.277)
- ✅ Generación de XML compatible con SIFEN
- ✅ Endpoint `/invoices/:id/xml` para generar documentos
- ✅ Base de datos preparada (`sifenConfigJson`)

---

## ⚠️ Lo Que Falta Configurar

1. **Certificado Digital** (obligatorio)
2. **Datos de Establecimiento**
3. **Timbrado Habilitado**
4. **Configuración de Empresa**

---

## 📋 PASO 1: Obtener Certificado Digital

### Opciones en Paraguay:

**1. SET Paraguay (Oficial)**
- Sitio: https://www.set.gov.py
- Costo: ~G. 200,000 - 300,000/año
- Proceso: 3-5 días hábiles

**2. Proveedores Autorizados:**
- **DigiCert**
- **GlobalSign**
- **Verisign Paraguay**

### Requisitos:
- ✅ RUC activo
- ✅ Cédula del representante legal
- ✅ Certificado de constitución (personas jurídicas)
- ✅ Comprobante de pago

### Formato del Certificado:
- **Archivo**: `.p12` o `.pfx`
- **Contraseña**: La que definas al crearlo
- **Guardar en**: `apps/api/certificados/certificado.p12`

---

## 📋 PASO 2: Habilitar Timbrado

### En la SET:

1. Ingresa a **Marangatú** (https://marangatu.set.gov.py)
2. Ve a **"Timbrados"**
3. Solicita **Timbrado Electrónico**
4. Completa:
   - Tipo de documento: Factura
   - Establecimiento: 001 (tu código)
   - Punto de expedición: 001
   - Rango: 0000001 a 9999999

### Datos que Obtendrás:
- ✅ Número de Timbrado (8 dígitos)
- ✅ Fecha de inicio
- ✅ Fecha de vencimiento
- ✅ Rango autorizado

---

## 📋 PASO 3: Configurar Tu Empresa

### Opción A: Usar el Script Automatizado

```powershell
cd "c:\Users\admin\facturación"
powershell -ExecutionPolicy Bypass -File .\configurar-sifen.ps1
```

### Opción B: Configurar Manualmente

1. **Edita el archivo** `SIFEN_CONFIG_EJEMPLO.json`

2. **Actualiza estos campos:**

```json
{
  "params": {
    "contribuyente": {
      "ruc": "TU-RUC-AQUI",          // ej: "80012345-6"
      "razonSocial": "TU EMPRESA SA",
      "nombreFantasia": "MI EMPRESA"
    },
    "timbrado": {
      "numero": "12345678",           // Tu número de timbrado
      "establecimiento": "001",
      "punto": "001",
      "fecha": "2024-01-01"           // Fecha de inicio del timbrado
    },
    "establecimientos": [
      {
        "codigo": "001",
        "denominacion": "Casa Matriz",
        "direccion": "Tu Dirección",
        "departamento": 11,           // 11 = Central
        "distrito": 1                 // 1 = Asunción
      }
    ]
  },
  "options": {
    "certificatePath": "./certificados/certificado.p12",
    "certificatePassword": "TU-CONTRASEÑA-AQUI",
    "testMode": true,                 // false para producción
    "sifenUrl": "https://sifen-test.set.gov.py/de/ws/sync/recibe.wsdl"
  }
}
```

---

## 📋 PASO 4: Actualizar Base de Datos

### Script SQL para Actualizar la Empresa:

```sql
-- Conectarse a PostgreSQL
-- Reemplaza el JSON con tu configuración

UPDATE companies
SET sifen_config_json = '{
  "params": {
    "contribuyente": {
      "ruc": "80012345-6",
      "razonSocial": "TU EMPRESA SA"
    },
    ...
  }
}'::jsonb
WHERE id = 'TU-COMPANY-ID';
```

### Opción PowerShell (Más Fácil):

Voy a crear un endpoint para actualizar esto desde la API.

---

## 📋 PASO 5: Estructura de Carpetas

Crea la carpeta para certificados:

```powershell
cd "c:\Users\admin\facturación\apps\api"
mkdir certificados
```

Copia tu certificado `.p12` en esa carpeta.

---

## 🧪 PASO 6: Probar Generación de XML

### Probar con una Factura Existente:

```powershell
# Login
$session = $null
Invoke-RestMethod -Uri "http://localhost:3001/auth/login" `
    -Method Post `
    -Headers @{"Content-Type"="application/json"} `
    -Body '{"email":"admin@demo.com","password":"admin123"}' `
    -SessionVariable session | Out-Null

# Obtener ID de factura
$invoices = Invoke-RestMethod -Uri "http://localhost:3001/invoices" -WebSession $session
$invoiceId = $invoices.data[0].id

# Generar XML SIFEN
$xmlResponse = Invoke-RestMethod -Uri "http://localhost:3001/invoices/$invoiceId/xml" `
    -Method Post `
    -WebSession $session

Write-Host "✅ XML Generado!"
Write-Host "CDC: $($xmlResponse.data.cdc)"
```

### Si Funciona, Verás:
```
✅ XML Generado!
CDC: 01800123456001001000000012024020112345678
```

---

## 📋 PASO 7: Enviar a SIFEN (Producción)

### Modo Test (Desarrollo):
```json
"testMode": true,
"sifenUrl": "https://sifen-test.set.gov.py/de/ws/sync/recibe.wsdl"
```

### Modo Producción:
```json
"testMode": false,
"sifenUrl": "https://sifen.set.gov.py/de/ws/sync/recibe.wsdl"
```

---

## 🔍 Códigos Importantes SIFEN

### Tipos de Documento:
- `1` = Factura Electrónica
- `4` = Autofactura Electrónica
- `5` = Nota de Crédito Electrónica
- `6` = Nota de Débito Electrónica
- `7` = Nota de Remisión Electrónica

### Tipos de Operación (Cliente):
- `1` = B2B (Empresa a Empresa)
- `2` = B2C (Empresa a Consumidor Final)
- `3` = B2G (Empresa a Gobierno)
- `4` = B2F (Empresa a Extranjero)

### Tipos de IVA:
- `1` = IVA 10%
- `2` = IVA 5%
- `3` = Exento
- `4` = Exonerado

### Condiciones de Pago:
- `1` = Contado
- `2` = Crédito

### Departamentos (ejemplos):
- `11` = Central
- `1` = Concepción
- `2` = San Pedro
- `10` = Alto Paraná

---

## 📊 Diagrama de Flujo SIFEN

```
1. Usuario crea factura en FactuPy
          ↓
2. Sistema genera XML con tu configuración
          ↓
3. XML se firma con certificado digital
          ↓
4. Se envía a SIFEN (test o producción)
          ↓
5. SIFEN valida y retorna CDC
          ↓
6. Sistema guarda CDC y genera PDF con QR
          ↓
7. PDF se envía por WhatsApp al cliente
```

---

## 🆘 Troubleshooting

### Error: "Falta certificado digital"
✅ Verifica que el archivo `.p12` exista en `apps/api/certificados/`

### Error: "Contraseña incorrecta"
✅ Actualiza `certificatePassword` en la configuración

### Error: "Timbrado inválido"
✅ Verifica que el timbrado esté activo en Marangatú

### Error: "RUC no válido"
✅ El formato debe ser: `12345678-9` (con guión)

### Error: "Departamento/Distrito inválido"
✅ Usa los códigos oficiales de SIFEN (ver arriba)

---

## 📚 Recursos Oficiales

- **Manual Técnico SIFEN**: https://ekuatia.set.gov.py/portal/ekuatia
- **Portal Marangatú**: https://marangatu.set.gov.py
- **Consultas CDC**: https://ekuatia.set.gov.py/consultas
- **Soporte SET**: 021-414-1000

---

## 🎯 Próximos Pasos

### Una vez configurado SIFEN:

1. ✅ **Generar XML** para cada factura
2. ✅ **Enviar a SIFEN** y obtener CDC
3. ✅ **Generar PDF/KuDE** con QR code del CDC
4. ✅ **Enviar por WhatsApp** automáticamente

### Mejoras Futuras:

- [ ] Envío automático a SIFEN al crear factura
- [ ] Generación de QR code con CDC
- [ ] Consulta de estado de documentos
- [ ] Exportación para Marangatú
- [ ] Eventos de inutilización/cancelación

---

## 💡 Ejemplo Completo

Ver archivo: `SIFEN_CONFIG_EJEMPLO.json` para una configuración completa funcional.

---

## ✅ Checklist de Configuración

- [ ] Obtener certificado digital (.p12)
- [ ] Guardar certificado en `apps/api/certificados/`
- [ ] Habilitar timbrado en Marangatú
- [ ] Configurar datos de empresa
- [ ] Configurar establecimiento
- [ ] Actualizar configuración SIFEN en DB
- [ ] Probar generación de XML en modo test
- [ ] Verificar CDC generado
- [ ] Cambiar a producción
- [ ] Probar envío completo (XML + PDF + WhatsApp)

---

¿Necesitas ayuda con algún paso? ¡Pregunta! 🚀
