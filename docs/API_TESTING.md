# Guía de Pruebas de API — Tazy-SM (Bruno API y cURL)

Colección de endpoints, matriz de permisos RBAC, instrucciones para **Bruno API** (formato OpenCollection 1.0.0), comandos `curl` y payloads JSON de prueba para el backend Spring Boot 4.2.0 con Spring Security 7 + JWT.

---

## 0. Uso rápido con Bruno API

Ya tienes la colección lista para abrir directamente en [docs/bruno/opencollection.yml](bruno/opencollection.yml).

1. En **Bruno**, elige **Open Collection** y selecciona la carpeta `tazy/docs/bruno`.
2. Variables configuradas en la colección (`Collection Settings → Variables`):
   - `baseUrl`: `http://localhost:8080`
   - `accessToken`: se rellena automáticamente mediante el script `Post-Response` al ejecutar `01-auth / Login`, `Register` o `Refresh`.
   - `refreshToken`: se guarda automáticamente y se limpia en `Logout`.
3. **Autenticación heredada (`Bearer {{accessToken}}`):**
   - La colección envía `Authorization: Bearer {{accessToken}}` por herencia en todas las carpetas protegidas.
   - **Regla importante:** Los endpoints públicos (`Login`, `Register`, `Refresh` y `Logout`) tienen **`Auth: None`**, porque `JwtAuthenticationFilter` rechaza tokens inválidos o vencidos con `401` incluso en rutas públicas.
4. **Subida de imágenes (`POST`/`PUT /api/v1/productos`) en Bruno:**
   - Selecciona **Body → Multipart Form**:
     - Fila 1 (`producto`): tipo **Text**, pega el JSON del producto y en la columna **Content-Type** escribe **`application/json`** (obligatorio para que Spring deserialice `@RequestPart("producto")`).
     - Fila 2 (`file`): tipo **File** y selecciona una imagen PNG, JPEG o WebP (máx. 5 MB), por ejemplo `backend/uploads/images/Camiseta_Arg.png`.
5. **Factura PDF JasperReports en Bruno:**
   - Al ejecutar `06-ventas-facturas / Descargar factura PDF`, Bruno renderiza directamente el PDF en el panel de respuesta y te permite guardarlo.

---

## 1. Configuración previa (`.env`)

1. Copia `.env.example` a `.env` en la raíz del proyecto (`tazy/.env`) y configura tu base MySQL y secreto JWT:
   ```bash
   cp .env.example .env
   openssl rand -base64 48
   ```
2. Crea la base de datos o ejecuta [schema.sql](../backend/src/main/resources/db/schema.sql) en MySQL 8+.
3. Al iniciar el backend (`mvn spring-boot:run`), `DataInitializer` crea los roles `ADMIN`, `VENDEDOR`, `ALMACEN` y el usuario administrador seed definido en `.env` (`ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`).

---

## 2. Matriz de roles y permisos

| Recurso | `ADMIN` | `VENDEDOR` | `ALMACEN` | Público |
|---|---|---|---|---|
| `POST /api/v1/auth/login`, `/register`, `/refresh`, `/logout` | Sí | Sí | Sí | Sí |
| `GET /api/v1/auth/me` | Sí | Sí | Sí | No |
| `/api/v1/usuarios/**` (cuentas y roles) | Sí | No | No | No |
| `GET /api/v1/clientes/**` | Sí | Sí | Sí | No |
| `POST/PUT/DELETE /api/v1/clientes/**` | Sí | Sí | No | No |
| `GET /api/v1/empleados/**` | Sí | Sí | No | No |
| `POST/PUT/DELETE /api/v1/empleados/**` | Sí | No | No | No |
| `GET /api/v1/proveedores/**` | Sí | Sí | Sí | No |
| `POST/PUT/DELETE /api/v1/proveedores/**` | Sí | No | Sí | No |
| `GET /api/v1/productos/**` | Sí | Sí | Sí | No |
| `POST/PUT/DELETE /api/v1/productos/**` | Sí | No | Sí | No |
| `GET /uploads/images/**` | Sí | Sí | Sí | Sí |
| `GET/POST /api/v1/ventas/**`, `GET /api/v1/ventas/{id}/factura/pdf` | Sí | Sí | No | No |
| `POST /api/v1/ventas/{id}/anular` | Sí | No | No | No |
| `GET /api/v1/dashboard/resumen` | Sí | Sí | Sí | No |
| `POST /api/prediccion/entrenar` | Sí | No | No | No |
| `GET /api/prediccion/valor_venta` | Sí | Sí | Sí | No |

---

## 3. Autenticación y Sesión JWT (`/api/v1/auth`)

### 3.1 Login
- **Bruno:** `POST {{baseUrl}}/api/v1/auth/login` · **Auth:** `None` · **Body → JSON**

```json
{
  "username": "admin",
  "password": "AdminTazy2026!"
}
```
```bash
curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"AdminTazy2026!"}'
```
**Response esperado (`200 OK`):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiJ9...",
  "expiresIn": 900,
  "user": {
    "id": 1,
    "username": "admin",
    "email": "admin@tazy.local",
    "roles": ["ADMIN"],
    "activo": true,
    "cuentaBloqueada": false,
    "empleadoId": 1,
    "empleadoNombre": "Administrador General"
  }
}
```
Para `curl`:
```bash
TOKEN="<pega_accessToken_aqui>"
REFRESH="<pega_refreshToken_aqui>"
```

### 3.2 Registro público (asigna rol `VENDEDOR`)
- **Bruno:** `POST {{baseUrl}}/api/v1/auth/register` · **Auth:** `None` · **Body → JSON**

```json
{
  "username": "vendedor_camila",
  "email": "camila@tazy.local",
  "password": "ClaveSegura2026!"
}
```
```bash
curl -s -X POST http://localhost:8080/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"vendedor_camila","email":"camila@tazy.local","password":"ClaveSegura2026!"}'
```

### 3.3 Perfil actual
- **Bruno:** `GET {{baseUrl}}/api/v1/auth/me` · **Auth:** `Inherit (Bearer {{accessToken}})`
```bash
curl -s http://localhost:8080/api/v1/auth/me -H "Authorization: Bearer $TOKEN"
```

### 3.4 Rotar Refresh Token
- **Bruno:** `POST {{baseUrl}}/api/v1/auth/refresh` · **Auth:** `None` · **Body → JSON**

Reutilizar un refresh token revocado anula toda la familia de sesión (`401`).
```json
{
  "refreshToken": "{{refreshToken}}"
}
```
```bash
curl -s -X POST http://localhost:8080/api/v1/auth/refresh \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"$REFRESH\"}"
```

### 3.5 Cerrar sesión
- **Bruno:** `POST {{baseUrl}}/api/v1/auth/logout` · **Auth:** `None` · **Body → JSON**
```json
{
  "refreshToken": "{{refreshToken}}"
}
```
```bash
curl -i -X POST http://localhost:8080/api/v1/auth/logout \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"$REFRESH\"}"
```

---

## 4. Administración de Cuentas y Roles (`/api/v1/usuarios`, solo `ADMIN`)

### 4.1 Listar cuentas
- **Bruno:** `GET {{baseUrl}}/api/v1/usuarios` · **Auth:** `Inherit`
```bash
curl -s http://localhost:8080/api/v1/usuarios -H "Authorization: Bearer $TOKEN"
```

### 4.2 Crear cuenta con roles
- **Bruno:** `POST {{baseUrl}}/api/v1/usuarios` · **Auth:** `Inherit` · **Body → JSON**
```json
{
  "username": "bodega_carlos",
  "email": "carlos.bodega@tazy.local",
  "password": "Almacen2026!",
  "roles": ["ALMACEN"],
  "empleadoId": null
}
```
```bash
curl -s -X POST http://localhost:8080/api/v1/usuarios \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"username":"bodega_carlos","email":"carlos.bodega@tazy.local","password":"Almacen2026!","roles":["ALMACEN"],"empleadoId":null}'
```

### 4.3 Actualizar roles
- **Bruno:** `PUT {{baseUrl}}/api/v1/usuarios/2/roles` · **Auth:** `Inherit` · **Body → JSON**
```json
{
  "roles": ["VENDEDOR", "ALMACEN"]
}
```

### 4.4 Activar / desactivar cuenta
- **Bruno:** `PATCH {{baseUrl}}/api/v1/usuarios/2/estado` · **Auth:** `Inherit` · **Body → JSON**
```json
{
  "activo": false,
  "cuentaBloqueada": false
}
```

---

## 5. Proveedores (`/api/v1/proveedores`)

### 5.1 Crear proveedor (`ADMIN` o `ALMACEN`)
- **Bruno:** `POST {{baseUrl}}/api/v1/proveedores` · **Auth:** `Inherit` · **Body → JSON**
```json
{
  "nombreEmpresa": "Textiles Chiquinquira SAS",
  "nit": "900456789-1",
  "encargado": "Pedro Gomez",
  "telefono": "3112223344",
  "correo": "ventas@textileschiq.com",
  "direccion": "Calle 16 # 9-25, Chiquinquira"
}
```
```bash
curl -s -X POST http://localhost:8080/api/v1/proveedores \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"nombreEmpresa":"Textiles Chiquinquira SAS","nit":"900456789-1","encargado":"Pedro Gomez","telefono":"3112223344","correo":"ventas@textileschiq.com","direccion":"Calle 16 # 9-25, Chiquinquira"}'
```

### 5.2 Listar, actualizar y eliminar lógico
- **Bruno:** `GET {{baseUrl}}/api/v1/proveedores?q=Textiles` · `PUT {{baseUrl}}/api/v1/proveedores/1` · `DELETE {{baseUrl}}/api/v1/proveedores/1`
```bash
curl -s "http://localhost:8080/api/v1/proveedores?q=Textiles" -H "Authorization: Bearer $TOKEN"
curl -i -X DELETE http://localhost:8080/api/v1/proveedores/1 -H "Authorization: Bearer $TOKEN"
```

---

## 6. Clientes (`/api/v1/clientes`) y Empleados (`/api/v1/empleados`)

### 6.1 Crear cliente (`ADMIN` o `VENDEDOR`)
- **Bruno:** `POST {{baseUrl}}/api/v1/clientes` · **Auth:** `Inherit` · **Body → JSON**
```json
{
  "nombre": "Maria Fernanda Rojas",
  "n_documento": 1053888999,
  "email": "maria.rojas@correo.com",
  "telefono": "3204567890",
  "direccion": "Carrera 8 # 14-12"
}
```
```bash
curl -s -X POST http://localhost:8080/api/v1/clientes \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"nombre":"Maria Fernanda Rojas","n_documento":1053888999,"email":"maria.rojas@correo.com","telefono":"3204567890","direccion":"Carrera 8 # 14-12"}'
```

### 6.2 Listar clientes y detalle
- **Bruno:** `GET {{baseUrl}}/api/v1/clientes` (query opcional `q`) · `GET {{baseUrl}}/api/v1/clientes/1`
```bash
curl -s "http://localhost:8080/api/v1/clientes?q=Maria" -H "Authorization: Bearer $TOKEN"
```

### 6.3 Crear empleado (solo `ADMIN`)
- **Bruno:** `POST {{baseUrl}}/api/v1/empleados` · **Auth:** `Inherit` · **Body → JSON**
```json
{
  "nombre": "Laura Martinez",
  "n_documento": 1053999111,
  "email": "laura.ventas@tazy.local",
  "telefono": "3129876543",
  "direccion": "Calle 11 # 7-40",
  "cargo": "Vendedor"
}
```

---

## 7. Productos y Carga de Archivos (`/api/v1/productos`)

Acepta `multipart/form-data` validando MIME (`image/png`, `image/jpeg`, `image/webp`), magic bytes reales y tamaño máximo de 5 MB.

### 7.1 Crear producto con imagen (`ADMIN` o `ALMACEN`)
- **Bruno:** `POST {{baseUrl}}/api/v1/productos` · **Auth:** `Inherit` · **Body → Multipart Form**
  - Parte `producto` (Text, **Content-Type: `application/json`**):
```json
{
  "sku": "CAM-ARG-M",
  "nombre": "Camiseta Oversize Algodon",
  "color": "Blanco",
  "descripcion": "Camiseta 100% algodon peinado 180g",
  "precio": 50000,
  "pIva": 0.19,
  "stock": 20,
  "stockMinimo": 5,
  "tipo": "Camiseta",
  "talla": "M",
  "idProveedor": 1
}
```
  - Parte `file` (File): `backend/uploads/images/Camiseta_Arg.png`

```bash
curl -s -X POST http://localhost:8080/api/v1/productos \
  -H "Authorization: Bearer $TOKEN" \
  -F 'producto={"sku":"CAM-ARG-M","nombre":"Camiseta Oversize Algodon","color":"Blanco","descripcion":"Camiseta 100% algodon peinado 180g","precio":50000,"pIva":0.19,"stock":20,"stockMinimo":5,"tipo":"Camiseta","talla":"M","idProveedor":1};type=application/json' \
  -F "file=@backend/uploads/images/Camiseta_Arg.png;type=image/png"
```

### 7.2 Actualizar producto (`file` opcional) y consultar catálogo
- **Bruno:** `PUT {{baseUrl}}/api/v1/productos/1` (`Multipart Form`, `file` opcional) · `GET {{baseUrl}}/api/v1/productos`
```bash
curl -s "http://localhost:8080/api/v1/productos?q=Camiseta&stockBajo=false" -H "Authorization: Bearer $TOKEN"
curl -I http://localhost:8080/uploads/images/Camiseta_Arg.png
```

---

## 8. Ventas POS y Factura PDF JasperReports (`/api/v1/ventas`)

### 8.1 Crear venta (`ADMIN` o `VENDEDOR`)
- **Bruno:** `POST {{baseUrl}}/api/v1/ventas` · **Auth:** `Inherit` · **Body → JSON**
- **Métodos de pago válidos:** `EFECTIVO`, `TARJETA`, `TRANSFERENCIA`, `NEQUI`, `DAVIPLATA`.
```json
{
  "id_cliente": 1,
  "id_empleado": 1,
  "metodo_pago": "TRANSFERENCIA",
  "detalles": [
    {
      "id_producto": 1,
      "cantidad": 2
    }
  ]
}
```
```bash
curl -s -X POST http://localhost:8080/api/v1/ventas \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id_cliente":1,"id_empleado":1,"metodo_pago":"TRANSFERENCIA","detalles":[{"id_producto":1,"cantidad":2}]}'
```

### 8.2 Listar, ver detalle, descargar PDF JasperReports y anular
- **Bruno:**
  - `GET {{baseUrl}}/api/v1/ventas?desde=2026-01-01T00:00:00&estado=COMPLETADA`
  - `GET {{baseUrl}}/api/v1/ventas/1`
  - `GET {{baseUrl}}/api/v1/ventas/1/factura/pdf` (previsualización PDF integrada en Bruno)
  - `POST {{baseUrl}}/api/v1/ventas/1/anular` (solo `ADMIN`)
```bash
curl -s -X GET http://localhost:8080/api/v1/ventas/1/factura/pdf \
  -H "Authorization: Bearer $TOKEN" \
  --output factura-1.pdf
```

---

## 9. Dashboard y Predicción ML

- **Dashboard:** `GET {{baseUrl}}/api/v1/dashboard/resumen` (**Auth:** `Inherit`)
- **Entrenar red neuronal (`ADMIN`):** `POST {{baseUrl}}/api/prediccion/entrenar` (**Auth:** `Inherit`)
- **Predecir unidades:** `GET {{baseUrl}}/api/prediccion/valor_venta?precio=119000` (**Auth:** `Inherit`)

```bash
curl -s http://localhost:8080/api/v1/dashboard/resumen -H "Authorization: Bearer $TOKEN"
curl -s -X POST http://localhost:8080/api/prediccion/entrenar -H "Authorization: Bearer $TOKEN"
curl -s "http://localhost:8080/api/prediccion/valor_venta?precio=119000" -H "Authorization: Bearer $TOKEN"
```

---

## 10. Casos de prueba negativos esperados (RFC 9457 `application/problem+json`)

1. **`401 Unauthorized` (sin token en ruta protegida):** `GET {{baseUrl}}/api/v1/clientes` con `Auth: None`
2. **`401 Unauthorized` (`refreshToken` enviado como `Bearer`):** `GET {{baseUrl}}/api/v1/clientes` con `Bearer {{refreshToken}}`
3. **`403 Forbidden` (rol `VENDEDOR` intentando entrenar ML o listar `/api/v1/usuarios`):** `POST {{baseUrl}}/api/prediccion/entrenar`
4. **`400 Bad Request` (validación DTO con mapa `errors`):** `POST {{baseUrl}}/api/v1/clientes` con `n_documento: -5`
5. **`409 Conflict` (stock insuficiente):** `POST {{baseUrl}}/api/v1/ventas` con `cantidad: 9999`
