package com.project.sales_manager_ml.features.ventas.dto;

import com.project.sales_manager_ml.features.ventas.model.EstadoVenta;
import com.project.sales_manager_ml.features.ventas.model.MetodoPago;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record VentaResponse(
        Long id,
        String numeroFactura,
        LocalDateTime fechaVenta,
        BigDecimal subtotal,
        BigDecimal totalIva,
        BigDecimal totalPagado,
        MetodoPago metodoPago,
        EstadoVenta estado,
        Long clienteId,
        String clienteNombre,
        Long clienteDocumento,
        Long empleadoId,
        String empleadoNombre,
        List<DetalleVentaResponse> detalles
) {}
