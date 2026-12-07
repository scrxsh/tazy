package com.project.sales_manager_ml.features.dashboard.dto;

import com.project.sales_manager_ml.features.productos.dto.ProductoResponse;
import com.project.sales_manager_ml.features.ventas.model.EstadoVenta;
import com.project.sales_manager_ml.features.ventas.model.MetodoPago;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record DashboardResumenResponse(
        long ventasTotales,
        long ventasHoy,
        BigDecimal ingresosTotales,
        BigDecimal ingresosMes,
        long clientesActivos,
        long productosActivos,
        int stockBajoCount,
        List<ProductoResponse> productosStockBajo,
        List<VentaResumenItem> ultimasVentas,
        List<TopProductoItem> topProductos
) {
    public record VentaResumenItem(
            Long id,
            String numeroFactura,
            LocalDateTime fechaVenta,
            String clienteNombre,
            String empleadoNombre,
            BigDecimal totalPagado,
            MetodoPago metodoPago,
            EstadoVenta estado
    ) {}

    public record TopProductoItem(
            Long productoId,
            String nombre,
            String sku,
            long unidadesVendidas,
            BigDecimal ingresos
    ) {}
}
