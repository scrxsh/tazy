package com.project.sales_manager_ml.features.ventas.repository;

import com.project.sales_manager_ml.features.ventas.model.DetalleVentaEntity;
import com.project.sales_manager_ml.features.ventas.model.EstadoVenta;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;

public interface DetalleVentaRepository extends JpaRepository<DetalleVentaEntity, Long> {

    List<DetalleVentaEntity> findByVentaId(Long ventaId);

    @Query("""
            SELECT d.producto.id AS productoId,
                   d.producto.nombre AS nombre,
                   d.producto.sku AS sku,
                   SUM(d.cantidad) AS unidadesVendidas,
                   SUM(d.subtotal) AS ingresos
            FROM DetalleVentaEntity d
            WHERE d.venta.estado = :estado
            GROUP BY d.producto.id, d.producto.nombre, d.producto.sku
            ORDER BY SUM(d.cantidad) DESC
            """)
    List<TopProductoProjection> findTopProductosVendidos(@Param("estado") EstadoVenta estado, Pageable pageable);

    interface TopProductoProjection {
        Long getProductoId();
        String getNombre();
        String getSku();
        Long getUnidadesVendidas();
        BigDecimal getIngresos();
    }
}
