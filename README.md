# Tazy-SM

Sistema web de gestión comercial, inventario, punto de venta (POS), facturación PDF y analítica predictiva para microempresas textiles.

## Ramas del repositorio

- `master`: Implementación principal full-stack (**Spring Boot 4.2.0 / Java 25** + **Angular 21 / Tailwind CSS 4**).
- `tazy-rust`: Rama reservada para la futura evaluación y migración a aplicación de escritorio en Rust (ver [`docs/rust-migration.md`](docs/rust-migration.md)).



## Stack tecnológico

| Capa | Tecnologías |
|---|---|
| **Backend** | Java 25, Spring Boot 4.2.0, Spring Security 7 + JJWT 0.12.6 (JWT/RBAC), Spring Data JPA, MySQL 8+, JasperReports 7.0.2 (PDF), DeepLearning4j 1.0.0-M2.1 (ML), Spring Boot Test + Spring Security Test |
| **Frontend** | Angular 21.1 (SSR + Signals), Tailwind CSS 4.1 (tokens Material Design 3 propios, sin librerías UI externas), Chart.js 4.6, TypeScript 5.9, Vitest 4 + jsdom |



## Estructura del proyecto

```text
tazy/
├── .env.example
├── backend/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── pom.xml
│   └── src/
│       ├── main/
│       │   ├── java/com/project/sales_manager_ml/
│       │   │   ├── config/             # SecurityConfig, CorsConfig, WebConfig, DataInitializer
│       │   │   ├── features/
│       │   │   │   ├── auth/           # Login, registro, refresh tokens, usuarios y roles
│       │   │   │   ├── clientes/       # Gestión de clientes
│       │   │   │   ├── empleados/      # Gestión de empleados
│       │   │   │   ├── proveedores/    # Gestión de proveedores
│       │   │   │   ├── productos/      # Catálogo, stock y carga segura de imágenes
│       │   │   │   ├── ventas/         # POS, detalle de venta, anulación y factura PDF
│       │   │   │   └── dashboard/      # KPIs y resumen operativo
│       │   │   ├── predictionModules/  # Red neuronal DL4J y endpoints de predicción
│       │   │   └── shared/             # Manejo global de errores RFC 9457 ProblemDetail
│       │   └── resources/
│       │       ├── application.yml
│       │       ├── db/schema.sql
│       │       └── reports/            # Plantillas JasperReports (.jrxml / .jasper)
│       └── test/                       # Pruebas unitarias y de seguridad
├── frontend/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── package.json
│   └── src/app/
│       ├── common/layout/              # Shell adaptativo (navbar, sidebar, bottom-nav)
│       ├── core/                       # Auth, guards, interceptor JWT, repositorios, tema y UI
│       ├── pages/                      # Vistas (auth, dashboard, productos, proveedores, ventas, usuarios, analytics, reportes)
│       ├── shared/                     # Modales accesibles y componentes UI (chart, paginator, snackbar)
│       └── testing/                    # Fakes y utilidades para pruebas en Vitest
├── infrastructure/
│   ├── .env.example                    # Plantilla de variables para Docker Compose
│   └── docker-compose.yml              # Orquestación de MySQL, backend y frontend SSR
├── docs/                               # Documentación de API, esquema BD, Docker y migración Rust
└── scripts/
    └── seed-curl.sh                    # Carga de datos de prueba vía API REST
```



## Arquitectura y funcionalidades principales

### Backend (`backend/`)
- **Seguridad JWT + RBAC (`ADMIN`, `VENDEDOR`, `ALMACEN`):** Access tokens cortos + refresh tokens rotatorios con detección de reúso en base de datos, contraseñas con BCrypt(12) y respuestas de error RFC 9457 `ProblemDetail` (`application/problem+json`).
- **Configuración segura por `.env`:** Carga nativa mediante `spring.config.import` desde `.env` en la raíz (plantilla en [`.env.example`](.env.example)). Al iniciar, `DataInitializer` crea los roles base y el usuario `ADMIN` inicial si no existe ninguno.
- **Base de datos normalizada:** Esquema en [`backend/src/main/resources/db/schema.sql`](backend/src/main/resources/db/schema.sql) con `DECIMAL(12,2)`, historial inmutable en `detalle_venta`, bloqueo pesimista `FOR UPDATE` sobre stock, soporte de anulación de ventas y borrado lógico.
- **Gestión segura de imágenes:** Carga `multipart/form-data` con validación de MIME, verificación de *magic bytes* (PNG/JPEG/WebP), tamaño máximo de 5 MB y protección contra *path traversal*.
- **Facturación PDF con JasperReports:** Generación de facturas usando [`factura_venta.jrxml`](backend/src/main/resources/reports/factura_venta.jrxml) / `.jasper`.
- **Analítica predictiva ML:** Módulo `predictionModules` con DeepLearning4j para predicción por precio y reentrenamiento restringido a `ADMIN`.

### Frontend (`frontend/`)
- **Angular 21 con SSR, Signals y Material Design 3 en Tailwind CSS 4:** Tokens M3 completos (tema claro y oscuro persistente), navegación adaptativa (rail, drawer y barra inferior móvil) y diálogos nativos `<dialog>` sin dependencias UI externas.
- **Vistas conectadas al API:** Auth (Login/Registro), Dashboard (KPIs y alertas de stock), Productos (con carga y previsualización de imágenes), Proveedores, Ventas / POS con descarga de factura PDF, Usuarios (Clientes, Empleados y Roles), Analítica ML y Reportes CSV/PDF.



## Puesta en marcha con Docker (Docker Compose)

### Requisitos previos
- Docker y Docker Compose
- JDK 25 y Maven 3.9+ (para compilar el `.jar` del backend antes de construir la imagen)

```bash
# 1. Configura las variables de entorno para Docker
cp infrastructure/.env.example infrastructure/.env
# Genera un JWT_SECRET Base64 >= 256 bits y actualiza infrastructure/.env:
openssl rand -base64 48

# 2. Compila el backend
cd backend
mvn clean package -DskipTests
cd ..

# 3. Construye y levanta MySQL + Backend + Frontend SSR
cd infrastructure
docker compose up --build
```

Servicios expuestos:
- **Frontend Angular SSR:** `http://localhost:4200`
- **Backend REST API:** `http://localhost:8080`
- **MySQL (`tazy_db`):** `localhost:3307`

Consulta la guía completa en [`docs/infrastructure-docs.md`](docs/infrastructure-docs.md).



## Puesta en marcha local

### Requisitos previos
- JDK 25 y Maven 3.9+
- MySQL 8+
- Node.js 20+ y npm 11 (`npm@11.11.0`)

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

### 3. Datos de prueba opcionales (Seed)
Con el backend levantado, puedes poblar proveedores, empleados, clientes, productos, ventas y anulaciones de ejemplo usando las credenciales definidas en `.env`:
```bash
./scripts/seed-curl.sh
```

### 4. Frontend (Angular 21 + SSR)
```bash
cd frontend
npm ci
npm start
# Pruebas unitarias (Vitest):
npx ng test --watch=false
# Build de producción y servidor SSR:
npm run build
npm run serve:ssr:tazy
```



## Documentación y utilidades

- [`docs/infrastructure-docs.md`](docs/infrastructure-docs.md) — Guía detallada de Dockerfiles, Docker Compose, volúmenes y variables de entorno.
- [`infrastructure/.env.example`](infrastructure/.env.example) — Plantilla de variables de entorno para Docker Compose.
- [`docs/API_TESTING.md`](docs/API_TESTING.md) — Guía de endpoints, matriz de roles RBAC y pruebas con cURL / Bruno.
- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) — Diseño y diagrama entidad-relación de la base de datos.
- [`docs/rust-migration.md`](docs/rust-migration.md) — Brief técnico de auditoría para la futura migración a Rust Desktop.
- [`scripts/seed-curl.sh`](scripts/seed-curl.sh) — Script Bash para poblar datos iniciales de prueba vía API.
