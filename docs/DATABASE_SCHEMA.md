# Diseño de Base de Datos — Tazy-SM

Esquema relacional completo definido en [schema.sql](../backend/src/main/resources/db/schema.sql) para MySQL 8.0+ (`InnoDB`, `utf8mb4_unicode_ci`).

## Diagrama Entidad–Relación

```mermaid
erDiagram
    roles ||--o{ usuario_roles : asignado_en
    usuarios ||--o{ usuario_roles : tiene
    empleados ||--o| usuarios : vincula
    usuarios ||--o{ refresh_tokens : emite
    proveedores ||--o{ productos : suministra
    clientes ||--o{ ventas : realiza
    empleados ||--o{ ventas : atiende
    ventas ||--|{ detalle_venta : contiene
    productos ||--o{ detalle_venta : incluido_en

    roles {
        bigint id PK
        varchar nombre UK "ADMIN | VENDEDOR | ALMACEN"
        varchar descripcion
    }
    usuarios {
        bigint id PK
        varchar username UK
        varchar email UK
        varchar password_hash
        bigint empleado_id FK
        tinyint activo
        tinyint cuenta_bloqueada
    }
    refresh_tokens {
        bigint id PK
        varchar token_hash UK "SHA-256"
        varchar familia_id "Deteccion de reuso"
        bigint usuario_id FK
        datetime expira_en
        tinyint revocado
    }
    empleados {
        bigint id PK
        varchar nombre
        bigint n_documento UK
        varchar email UK
        varchar telefono
        varchar direccion
        varchar cargo
        tinyint activo
    }
    clientes {
        bigint id PK
        varchar nombre
        bigint n_documento UK
        varchar email UK
        varchar telefono
        varchar direccion
        tinyint activo
    }
    proveedores {
        bigint id PK
        varchar nombre_empresa
        varchar nit UK
        varchar encargado
        varchar telefono
        varchar correo UK
        varchar direccion
        tinyint activo
    }
    productos {
        bigint id PK
        varchar sku UK
        varchar img_prenda
        varchar nombre
        varchar color
        decimal precio "DECIMAL(12,2)"
        decimal p_iva "DECIMAL(5,4)"
        decimal precio_final "DECIMAL(12,2)"
        int stock
        int stock_minimo
        varchar tipo
        varchar talla
        tinyint activo
        bigint id_proveedor FK
    }
    ventas {
        bigint id PK
        varchar numero_factura UK
        datetime fecha_venta
        decimal subtotal "DECIMAL(12,2)"
        decimal total_iva "DECIMAL(12,2)"
        decimal total_pagado "DECIMAL(12,2)"
        varchar metodo_pago
        varchar estado "COMPLETADA | ANULADA"
        bigint id_cliente FK
        bigint id_empleado FK
    }
    detalle_venta {
        bigint id PK
        bigint id_venta FK
        bigint id_producto FK
        int cantidad
        decimal precio_base_unitario "DECIMAL(12,2)"
        decimal p_iva_aplicado "DECIMAL(5,4)"
        decimal precio_unitario "DECIMAL(12,2)"
        decimal valor_iva "DECIMAL(12,2)"
        decimal subtotal "DECIMAL(12,2)"
    }
```

## Mejoras clave frente al diseño anterior

1. **Precisión financiera exacta:** Todos los importes monetarios e impuestos migraron de `FLOAT` a `DECIMAL(12,2)` y `DECIMAL(5,4)`, evitando errores de redondeo binario.
2. **Corrección del doble IVA e inmutabilidad histórica:** `detalle_venta` ahora guarda `precio_base_unitario`, `p_iva_aplicado`, `precio_unitario`, `valor_iva` y `subtotal` como instantánea al momento de vender; si un producto cambia de precio en el futuro, las facturas históricas no se alteran.
3. **Autenticación, RBAC y rotación de sesiones:** Nuevas tablas `roles`, `usuarios`, `usuario_roles` y `refresh_tokens` (almacenados con hash SHA-256 e identificador de familia para detectar reutilización).
4. **Integridad referencial y restricciones:** Claves únicas en `n_documento`, correos, `sku`, `nit` y `numero_factura`; restricciones `CHECK` en precios positivos, rangos de IVA (`0..1`), stock no negativo y cantidades de venta `> 0`.
5. **Borrado lógico (`activo`):** Clientes, empleados, proveedores y productos se desactivan en lugar de borrarse físicamente (`ON DELETE RESTRICT` en `ventas`/`detalle_venta`), preservando la trazabilidad contable y de JasperReports.
