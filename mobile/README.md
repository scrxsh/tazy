# Tazy Mobile (`ng-native` + Expo Go)

MVP móvil de **Tazy-SM** construido con **Angular Native (`@ng-native/*`)** y **Expo** para probar en **Expo Go** sobre dispositivo físico Android o iOS conectado al backend Spring Boot en la red local.

## Funcionalidades incluidas

- **Autenticación JWT (`/login`, `/register`)**: Inicio de sesión y registro con persistencia en `AsyncStorage` y refresco automático de tokens en respuestas `401`.
- **Configuración de Servidor API en vivo**: Puedes definir la IP local del backend directamente desde la pantalla de **Login** ("Cambiar IP") o en la pestaña **Cuenta** con botón de prueba de conexión.
- **Dashboard BI**: KPIs comerciales, alertas de stock bajo, top prendas y últimas ventas (`ADMIN` / `ALMACEN`), más accesos rápidos para otros roles.
- **Catálogo de Prendas + Detalle nativo**: Búsqueda, filtros por estado de stock/tipo, creación de prendas (`POST`), vista de detalle en stack nativo (`/producto/:id`), edición JSON (`PUT`) y desactivación (`DELETE`).
- **Ventas y POS + Historial**: Carrito con cálculo de subtotal/IVA/total en COP, selector de cliente, empleado y método de pago, emisión de ventas, detalle de factura y anulación (`ADMIN`).

## Puesta en marcha con Expo Go

### 1. Inicia el backend en tu PC

Desde `/home/will/dev-env/tazy/backend`:

```bash
mvn spring-boot:run
```

### 2. Obtén la IP local de tu PC en la red Wi-Fi

```bash
ip -4 addr show | grep inet
```

Ejemplo: `192.168.1.15`. Verifica que tu teléfono esté en la **misma red Wi-Fi** y que el puerto `8080` no esté bloqueado por el firewall.

### 3. Configura la URL del API (opcional por `.env` o directo en la app)

```bash
cd /home/will/dev-env/tazy/mobile
cp .env.example .env
# Edita .env con tu IP:
# EXPO_PUBLIC_API_URL=http://192.168.1.15:8080
```

También puedes omitir `.env` y cambiar la URL directamente en la tarjeta **Servidor API** de la pantalla de inicio de sesión.

### 4. Inicia Expo y abre en Expo Go

```bash
cd /home/will/dev-env/tazy/mobile
npx expo start
```

Escanea el código QR con la app **Expo Go** en Android (o la Cámara en iOS).

## Comandos de verificación local

```bash
npm run typecheck   # Verifica Metro + compilación AOT Angular (ngc)
npm test            # Pruebas unitarias en Node (Vitest + @ng-native/testing)
```
