# Tazy-SM

Sistema web de gestión comercial, inventario, punto de venta (POS), facturación PDF y analítica predictiva para microempresas textiles.

## Ramas del repositorio
- `master`: Implementación principal con **Spring Boot 4.2.0 (Java 25) + Spring Security 7 JWT/Roles + MySQL + JasperReports + DeepLearning4j** en el backend y **Angular 21 (SSR + Signals + Material Design 3 con Tailwind CSS 4)** en el frontend.
- `tazy-rust`: Rama preparada para la futura migración del backend a Rust (actualmente reservada sin código Rust).

---

## Arquitectura y funcionalidades principales

### Backend (`backend/`)
- **Seguridad JWT + RBAC (`ADMIN`, `VENDEDOR`, `ALMACEN`):** Access tokens cortos + Refresh tokens rotatorios con detección de reúso en base de datos, contraseñas con BCrypt(12), respuestas RFC 9457 `ProblemDetail` (`application/problem+json`).
- **Configuración segura por `.env`:** Carga nativa mediante `spring.config.import` desde `.env` en la raíz (plantilla versionada en [`.env.example`](.env.example)).
- **Base de datos rediseñada:** Esquema normalizado en [`backend/src/main/resources/db/schema.sql`](backend/src/main/resources/db/schema.sql) con `DECIMAL(12,2)`, historial inmutable en `detalle_venta`, bloqueo pesimista `FOR UPDATE` en stock y borrado lógico.
- **Gestión segura de imágenes:** Carga `multipart/form-data` con validación de MIME, verificación de *magic bytes* (PNG/JPEG/WebP), tamaño máximo de 5 MB y protección contra *path traversal*.
- **Facturación PDF con JasperReports:** Se mantiene intacta la plantilla [`factura_venta.jrxml`](backend/src/main/resources/reports/factura_venta.jrxml) / `.jasper`.
- **Analítica predictiva ML:** Módulo `predictionModules` preservado con DeepLearning4j para predicción por precio y entrenamiento protegido para `ADMIN`.

### Frontend (`frontend/`)
- **Angular 21 con Material Design 3 usando únicamente Tailwind CSS 4:** Tokens M3 completos (tema claro y oscuro persistente), navegación adaptativa (Drawer/Rail), diálogos nativos accesibles (`<dialog>`) y cero librerías externas de componentes UI.
- **Vistas completas conectadas al API:** Login/Registro, Dashboard con KPIs y alertas de stock, Catálogo de Productos con carga/preview de imágenes, Proveedores, POS y Facturación PDF, Personas y Cuentas (Clientes, Empleados, Roles), Analítica ML y Reportes CSV/PDF.

---

## Puesta en marcha local

### 1. Variables de entorno y Base de Datos
```bash
cp .env.example .env
# Edita .env con tu usuario/clave de MySQL y genera un JWT_SECRET Base64 >= 256 bits:
openssl rand -base64 48
```
Opcionalmente carga el esquema manual en MySQL:
```bash
mysql -u root -p < backend/src/main/resources/db/schema.sql
```

### 2. Backend (Java 25 + Maven)
```bash
cd backend
mvn spring-boot:run
# Pruebas unitarias y de seguridad:
mvn test
```

### 3. Frontend (Node 24 + Angular 21)
```bash
cd frontend
npm ci
npm start
# Pruebas y build de producción:
npx ng test --watch=false
npm run build
```

---

## Documentación adicional
- [Guía de pruebas de API (Bruno y cURL)](docs/API_TESTING.md)
- [Colección lista para Bruno API (OpenCollection 1.0.0)](docs/bruno/opencollection.yml)
- [Diseño y diagrama de base de datos](docs/DATABASE_SCHEMA.md)
