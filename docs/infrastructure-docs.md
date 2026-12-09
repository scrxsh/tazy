# Dockerización e Infraestructura — Tazy-SM

Guía rápida para construir y ejecutar **Tazy-SM** con Docker y Docker Compose (MySQL 8+, Backend Spring Boot 4 / Java 25 y Frontend Angular 21 SSR).

---

## A. Spring Boot (`backend/`)

### Requisitos previos
- JDK 25 y Maven 3.9+ instalados en local.

### 1. Compilar el `.jar`

Antes de construir la imagen del backend, genera el empaquetado con Maven (repítelo en cada release o cambio de código Java):

```bash
cd backend
mvn clean package -DskipTests
```

El artefacto ejecutable se generará dentro de `backend/target/` (por ejemplo `sales_manager_ml-0.2.0.jar`).

### 2. `Dockerfile` y `.dockerignore` del backend

#### [`backend/Dockerfile`](../backend/Dockerfile)

```dockerfile
FROM eclipse-temurin:25-jre

RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 fontconfig fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ARG JAR_FILE=target/*.jar

COPY ${JAR_FILE} app.jar

RUN groupadd -r spring && useradd -r -g spring -d /app spring \
    && mkdir -p /app/uploads/images /app/uploads/models \
    && chown -R spring:spring /app

USER spring:spring

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
```

#### [`backend/.dockerignore`](../backend/.dockerignore)

```text
.git
.gitignore
.idea
.vscode

src/
uploads/
*.md
README*
Dockerfile
docker-compose*.yml

target/*.original
target/*-sources.jar
target/*-javadoc.jar
```

#### Explicación de las decisiones del backend

- **`FROM eclipse-temurin:25-jre`**: usa la imagen base JRE 25 sobre Debian/Ubuntu (`glibc`), alineada con `<java.version>25</java.version>` en `backend/pom.xml`. Se evita `alpine` (`musl`) porque `nd4j-native` (DeepLearning4j) requiere `glibc` y `libgomp1` al inicializarse en el arranque (`PrediccionService`).
- **`libgomp1 fontconfig fonts-dejavu-core`**: dependencias nativas mínimas para OpenMP (`nd4j-native`) y renderizado tipográfico `SansSerif` en la generación de facturas PDF con JasperReports 7.
- **`WORKDIR /app` y directorios `/app/uploads/...`**: crea las rutas donde `FileStorageService` guarda imágenes de productos (`UPLOAD_DIR=uploads/images`) y `PrediccionService` persiste el modelo neuronal (`ML_MODEL_PATH=uploads/models/xshells.zip`), con permisos para el usuario no-root `spring`.
- **`JWT_SECRET` simétrico**: a diferencia de esquemas con llaves RSA en disco, Tazy-SM firma sus tokens JWT con HMAC usando la variable de entorno `JWT_SECRET` (Base64 >= 256 bits), por lo que no requiere scripts ni volúmenes de llaves PEM.

**Construir solo la imagen del backend (opcional):**

```bash
cd backend
docker build -t tazy-backend .
```

---

## B. Angular SSR (`frontend/`)

Angular 21 con SSR incluye su propio servidor Node/Express (`dist/tazy/server/server.mjs`), por lo que no requiere Nginx adicional. En [`frontend/angular.json`](../frontend/angular.json) se habilitan los hosts permitidos mediante `"allowedHosts": ["localhost", "127.0.0.1", "frontend", "tazy-frontend"]` (ampliable en tiempo de ejecución con `NG_ALLOWED_HOSTS`).

### `Dockerfile` y `.dockerignore` del frontend

#### [`frontend/Dockerfile`](../frontend/Dockerfile)

```dockerfile
# Etapa 1
FROM node:24-alpine AS build

WORKDIR /app

COPY package*.json ./

RUN npm ci --ignore-scripts

COPY . .

RUN npm run build

# Etapa 2
FROM node:24-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

ENV PORT=4000

COPY --from=build /app/dist ./dist

COPY --from=build /app/package*.json ./

RUN npm ci --omit=dev --ignore-scripts

EXPOSE 4000

USER node

CMD ["node", "dist/tazy/server/server.mjs"]
```

#### [`frontend/.dockerignore`](../frontend/.dockerignore)

```text
node_modules
dist
.angular
.git
.vscode
```

#### Explicación por etapas

- **Etapa 1 (`build`)**: instala todas las dependencias con `npm ci --ignore-scripts`, copia el código fuente y compila el bundle cliente + servidor SSR con `npm run build`.
- **Etapa 2 (`runner`)**: parte de una imagen limpia de `node:24-alpine`, copia únicamente `dist/` y `package*.json`, instala solo dependencias de producción (`--omit=dev --ignore-scripts`), ejecuta bajo el usuario no-root `node` y levanta Express en el puerto `4000` con `dist/tazy/server/server.mjs`.

**Construir solo la imagen del frontend (opcional):**

```bash
cd frontend
docker build -t tazy-frontend .
```

---

## C. Docker Compose (`infrastructure/`)

### 1. Variables de entorno

Crea el archivo `infrastructure/.env` a partir de la plantilla [`infrastructure/.env.example`](../infrastructure/.env.example):

```bash
cp infrastructure/.env.example infrastructure/.env
```

Genera una clave JWT segura (Base64 >= 256 bits) y reemplaza `JWT_SECRET` y `MYSQL_PASSWORD` / `DB_PASS` en `infrastructure/.env`:

```bash
openssl rand -base64 48
```

Contenido base de [`infrastructure/.env.example`](../infrastructure/.env.example):

```dotenv
# --- Base de datos MySQL (contenedor db) ---
MYSQL_RANDOM_ROOT_PASSWORD=yes
MYSQL_DATABASE=tazy_db
MYSQL_USER=tazy_user
MYSQL_PASSWORD=cambia_esta_clave

# --- Backend Spring Boot ---
SERVER_PORT=8080
# En Docker Compose usa host "db:3306"; en desarrollo local usa "localhost:3306" (o "localhost:3307")
DB_URL=jdbc:mysql://db:3306/tazy_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=America/Bogota
DB_USER=tazy_user
DB_PASS=cambia_esta_clave
DDL_AUTO=update
JPA_SHOW_SQL=false

# Clave Base64 >= 256 bits (generar con: openssl rand -base64 48)
JWT_SECRET=REEMPLAZA_CON_CLAVE_BASE64_DE_AL_MENOS_32_BYTES
JWT_ACCESS_EXPIRATION_MS=900000
JWT_REFRESH_EXPIRATION_MS=604800000

CORS_ALLOWED_ORIGINS=http://localhost:4200
UPLOAD_DIR=uploads/images
PUBLIC_BASE_URL=http://localhost:8080
ML_MODEL_PATH=uploads/models/xshells.zip

# Seed inicial (solo se crea si no existe ningun usuario ADMIN)
ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@tazy.local
ADMIN_PASSWORD=AdminTazy2026!

# --- Frontend Angular SSR (runtime opcional) ---
PORT=4000
NG_ALLOWED_HOSTS=localhost,127.0.0.1,frontend,tazy-frontend
```

### 2. Inicialización automática de MySQL

El servicio `db` monta directamente el esquema canónico [`backend/src/main/resources/db/schema.sql`](../backend/src/main/resources/db/schema.sql) en `/docker-entrypoint-initdb.d/01-schema.sql:ro`. Cuando el volumen `mysql_data` se inicializa por primera vez, MySQL crea la base `tazy_db`, todas sus tablas y otorga acceso al usuario configurado en `MYSQL_USER`.

### 3. [`infrastructure/docker-compose.yml`](../infrastructure/docker-compose.yml)

```yaml
services:
  db:
    image: mysql:latest
    container_name: tazy-db
    env_file: .env
    volumes:
      - mysql_data:/var/lib/mysql
      - ../backend/src/main/resources/db/schema.sql:/docker-entrypoint-initdb.d/01-schema.sql:ro
    ports:
      - "3307:3306"
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "127.0.0.1"]
      interval: 10s
      timeout: 5s
      retries: 10

  backend:
    build: ../backend
    container_name: tazy-backend
    env_file: .env
    ports:
      - "8080:8080"
    volumes:
      - tazy_uploads:/app/uploads
    depends_on:
      db:
        condition: service_healthy

  frontend:
    build: ../frontend
    container_name: tazy-frontend
    ports:
      - "4200:4000"
    depends_on:
      - backend

volumes:
  mysql_data:
  tazy_uploads:
```

### 4. Puertos y volúmenes

| Servicio | Contenedor | Puerto Host -> Contenedor | Persistencia |
|---|---|---|---|
| **Frontend SSR** | `tazy-frontend` | `4200 -> 4000` | — |
| **Backend API** | `tazy-backend` | `8080 -> 8080` | `tazy_uploads:/app/uploads` (imágenes y modelo DL4J) |
| **MySQL** | `tazy-db` | `3307 -> 3306` | `mysql_data:/var/lib/mysql` |

### 5. Comandos útiles

Desde `infrastructure/`:

```bash
# Construir imágenes y levantar todos los servicios
docker compose up --build

# Levantar en segundo plano
docker compose up -d

# Ver logs en tiempo real
docker compose logs -f
docker compose logs -f tazy-backend

# Detener contenedores (conserva volúmenes)
docker compose down

# Detener y eliminar volúmenes (reinicia BD e imágenes/modelo ML)
docker compose down -v
```

Con el stack levantado, puedes cargar datos de prueba usando las credenciales configuradas en `.env`:

```bash
./scripts/seed-curl.sh
```
