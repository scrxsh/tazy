package com.project.sales_manager_ml.features.productos.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record ProductoResponse(
        Long id,
        String sku,
        String nombre,
        String color,
        String descripcion,
        BigDecimal precio,
        BigDecimal pIva,
        BigDecimal precioFinal,
        Integer stock,
        Integer stockMinimo,
        boolean stockBajo,
        String tipo,
        String talla,
        String imgPrenda,
        String imagenUrl,
        Long idProveedor,
        String nombreProveedor,
        boolean activo,
        Instant createdAt
) {}
