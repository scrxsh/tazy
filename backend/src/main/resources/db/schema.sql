-- =============================================================================
-- Tazy-SM - Esquema relacional normalizado para MySQL 8.0+
-- Mejoras respecto al esquema inicial:
--   * Tipos exactos DECIMAL(12,2) y DECIMAL(5,4) para montos e IVA (cero Float).
--   * Seguridad RBAC (roles, usuarios, usuario_roles, refresh_tokens con familia).
--   * Unicidad en documentos, correos, SKU, NIT y numero_factura.
--   * Restricciones CHECK, indices compuestos, FKs explicitas y auditoria temporal.
--   * Borrado logico (activo = 1) para preservar historial de ventas y reportes.
-- =============================================================================

CREATE DATABASE IF NOT EXISTS tazy_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE tazy_db;

CREATE TABLE IF NOT EXISTS roles (
    id BIGINT NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(30) NOT NULL,
    descripcion VARCHAR(150) NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_roles_nombre UNIQUE (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS empleados (
    id BIGINT NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(100) NOT NULL,
    n_documento BIGINT NOT NULL,
    email VARCHAR(100) NOT NULL,
    telefono VARCHAR(15) NOT NULL,
    direccion VARCHAR(120) NOT NULL,
    cargo VARCHAR(60) NOT NULL DEFAULT 'Vendedor',
    activo TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_empleados_documento UNIQUE (n_documento),
    CONSTRAINT uk_empleados_email UNIQUE (email),
    INDEX idx_empleados_activo_nombre (activo, nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS usuarios (
    id BIGINT NOT NULL AUTO_INCREMENT,
    username VARCHAR(60) NOT NULL,
    email VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    empleado_id BIGINT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    cuenta_bloqueada TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_usuarios_username UNIQUE (username),
    CONSTRAINT uk_usuarios_email UNIQUE (email),
    CONSTRAINT uk_usuarios_empleado UNIQUE (empleado_id),
    CONSTRAINT fk_usuarios_empleado FOREIGN KEY (empleado_id) REFERENCES empleados (id)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS usuario_roles (
    usuario_id BIGINT NOT NULL,
    rol_id BIGINT NOT NULL,
    PRIMARY KEY (usuario_id, rol_id),
    CONSTRAINT fk_usuario_roles_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_usuario_roles_rol FOREIGN KEY (rol_id) REFERENCES roles (id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id BIGINT NOT NULL AUTO_INCREMENT,
    token_hash VARCHAR(64) NOT NULL,
    familia_id VARCHAR(36) NOT NULL,
    usuario_id BIGINT NOT NULL,
    expira_en DATETIME(6) NOT NULL,
    revocado TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_refresh_tokens_hash UNIQUE (token_hash),
    INDEX idx_refresh_tokens_usuario (usuario_id),
    INDEX idx_refresh_tokens_familia (familia_id),
    CONSTRAINT fk_refresh_tokens_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clientes (
    id BIGINT NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(100) NOT NULL,
    n_documento BIGINT NOT NULL,
    email VARCHAR(100) NOT NULL,
    telefono VARCHAR(15) NOT NULL,
    direccion VARCHAR(120) NOT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_clientes_documento UNIQUE (n_documento),
    CONSTRAINT uk_clientes_email UNIQUE (email),
    INDEX idx_clientes_activo_nombre (activo, nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS proveedores (
    id BIGINT NOT NULL AUTO_INCREMENT,
    nombre_empresa VARCHAR(100) NOT NULL,
    nit VARCHAR(30) NULL,
    encargado VARCHAR(100) NOT NULL,
    telefono VARCHAR(15) NULL,
    correo VARCHAR(100) NOT NULL,
    direccion VARCHAR(120) NOT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_proveedores_correo UNIQUE (correo),
    CONSTRAINT uk_proveedores_nit UNIQUE (nit),
    INDEX idx_proveedores_activo_empresa (activo, nombre_empresa)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS productos (
    id BIGINT NOT NULL AUTO_INCREMENT,
    sku VARCHAR(40) NOT NULL,
    img_prenda VARCHAR(255) NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    color VARCHAR(45) NOT NULL,
    descripcion VARCHAR(400) NULL,
    precio DECIMAL(12, 2) NOT NULL,
    p_iva DECIMAL(5, 4) NOT NULL DEFAULT 0.1900,
    precio_final DECIMAL(12, 2) NOT NULL,
    stock INT NOT NULL,
    stock_minimo INT NOT NULL DEFAULT 5,
    tipo VARCHAR(40) NOT NULL,
    talla VARCHAR(10) NOT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    id_proveedor BIGINT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_productos_sku UNIQUE (sku),
    CONSTRAINT chk_productos_precio CHECK (precio > 0),
    CONSTRAINT chk_productos_iva CHECK (p_iva >= 0 AND p_iva <= 1),
    CONSTRAINT chk_productos_stock CHECK (stock >= 0),
    CONSTRAINT chk_productos_stock_minimo CHECK (stock_minimo >= 0),
    INDEX idx_productos_activo_tipo (activo, tipo),
    INDEX idx_productos_nombre (nombre),
    CONSTRAINT fk_productos_proveedor FOREIGN KEY (id_proveedor) REFERENCES proveedores (id)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ventas (
    id BIGINT NOT NULL AUTO_INCREMENT,
    numero_factura VARCHAR(30) NOT NULL,
    fecha_venta DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    subtotal DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    total_iva DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    total_pagado DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    metodo_pago VARCHAR(20) NOT NULL DEFAULT 'EFECTIVO',
    estado VARCHAR(20) NOT NULL DEFAULT 'COMPLETADA',
    id_cliente BIGINT NOT NULL,
    id_empleado BIGINT NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_ventas_numero_factura UNIQUE (numero_factura),
    CONSTRAINT chk_ventas_totales CHECK (subtotal >= 0 AND total_iva >= 0 AND total_pagado >= 0),
    INDEX idx_ventas_fecha (fecha_venta),
    INDEX idx_ventas_estado (estado),
    CONSTRAINT fk_ventas_cliente FOREIGN KEY (id_cliente) REFERENCES clientes (id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_ventas_empleado FOREIGN KEY (id_empleado) REFERENCES empleados (id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS detalle_venta (
    id BIGINT NOT NULL AUTO_INCREMENT,
    id_venta BIGINT NOT NULL,
    id_producto BIGINT NOT NULL,
    cantidad INT NOT NULL,
    precio_base_unitario DECIMAL(12, 2) NOT NULL,
    p_iva_aplicado DECIMAL(5, 4) NOT NULL,
    precio_unitario DECIMAL(12, 2) NOT NULL,
    valor_iva DECIMAL(12, 2) NOT NULL,
    subtotal DECIMAL(12, 2) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT chk_detalle_cantidad CHECK (cantidad > 0),
    INDEX idx_detalle_venta_venta (id_venta),
    INDEX idx_detalle_venta_producto (id_producto),
    CONSTRAINT fk_detalle_venta_venta FOREIGN KEY (id_venta) REFERENCES ventas (id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_detalle_venta_producto FOREIGN KEY (id_producto) REFERENCES productos (id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
