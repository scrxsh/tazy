package com.project.sales_manager_ml.features.ventas.dto;

import java.math.BigDecimal;

public record DetalleVentaResponse(
        Long id,
        Long productoId,
        String productoSku,
        String productoNombre,
        Integer cantidad,
        BigDecimal precioBaseUnitario,
        BigDecimal pIvaAplicado,
        BigDecimal precioUnitario,
        BigDecimal valorIva,
        BigDecimal subtotal
) {}
