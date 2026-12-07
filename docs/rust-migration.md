Actúa como un Arquitecto de Software Senior y Consultor de Producto especializado en migraciones a Rust Desktop (Windows/Linux) y sistemas POS/contables para retail.

Tu objetivo es auditar este repositorio local (`tazy`) y evaluar con total honestidad qué posibilidades reales tiene de evolucionar o migrarse a una aplicación de escritorio en Rust (Windows y Linux) enfocada en reemplazar software contable antiguo en tiendas de ropa.

### Paso 1: Inspección local obligatoria
Antes de concluir, lee el proyecto real:
1. Revisa la estructura completa de carpetas, dependencias y archivos de configuración.
2. Ejecuta `git log --stat -n 30` y `git shortlog -sn` para analizar el ritmo de desarrollo, madurez, refactorizaciones y deuda técnica.
3. Identifica el stack actual, el modelo de datos (si existe), la lógica de negocio real implementada y qué partes son funcionales vs. prototipo o código muerto.

### Paso 2: Entregable del análisis
Responde de forma directa y técnica cubriendo estos 6 puntos:

1. **Estado real del repo (Diagnóstico sin filtros):**
   - Qué hace realmente hoy el proyecto y qué tan lejos está de producción.
   - Qué hallazgos clave dejó el historial de commits (consistencia, arquitectura, deuda técnica).

2. **Reutilización vs. Reescritura para Rust Desktop:**
   - Qué lógica de negocio, modelos de datos o componentes de ML/IA se pueden rescatar (por ejemplo, inferencia vía ONNX o esquemas de BD) y qué conviene descartar por completo.
   - Recomendación concreta de stack en Rust para este caso: **Tauri + Frontend Web** vs. **GUI nativa (iced/egui/Slint)** + **SQLite offline-first**, justificando según el código actual.

3. **Brecha funcional para tiendas de ropa y reemplazo contable:**
   - Evalúa qué falta en el repo para cubrir: matriz de tallas/colores/temporadas, cambios y devoluciones, cierre de caja, hardware POS (impresoras térmicas ESC/POS y lectores de código de barras) y requisitos contables/fiscales (facturación electrónica, IVA, reportes para contador).

4. **Viabilidad real (Veredicto):**
   - Califica la viabilidad técnica y comercial (Alta / Media / Baja) explicando los 3 mayores riesgos de fracaso.

5. **Hoja de ruta pragmática (MVP):**
   - Propón un plan en 3 fases concretas (qué construir primero para tener una versión usable y vendible en una tienda de ropa real, sin quedar atrapado intentando programar un ERP contable completo desde cero).

6. **Propuesta de arquitectura objetivo (Rust + Tauri + SQLite):**
   - **Estructura de carpetas:** Genera el árbol de directorios recomendado para el proyecto Tauri, separando claramente el frontend y las capas del backend en `src-tauri/src/` (comandos Tauri, lógica de negocio/dominio, repositorios SQLite, adaptador de impresión ESC/POS y módulo opcional de inferencia ONNX si el repo actual lo justifica).
   - **Esquema SQLite (DDL):** Escribe el SQL inicial con las tablas, claves foráneas e índices necesarios para el MVP de una tienda de ropa (productos base, variantes de talla/color/SKU, inventario/movimientos, ventas, detalle de venta, cambios/devoluciones y sesiones/cierre de caja), adaptando cualquier entidad útil que hayas encontrado en `tazy`. Usa tipos seguros para dinero (enteros en centavos o texto decimal, nunca `REAL`/`FLOAT`).
   - **Dependencias clave (`Cargo.toml`):** Lista los crates esenciales recomendados (`sqlx` o `rusqlite`, `serde`, `rust_decimal`, `chrono`, manejo de errores y migraciones) con una breve justificación de cada uno.