package com.project.sales_manager_ml.features.ventas.repository;

import com.project.sales_manager_ml.features.ventas.model.EstadoVenta;
import com.project.sales_manager_ml.features.ventas.model.VentaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface VentaRepository extends JpaRepository<VentaEntity, Long> {

    @Query("""
            SELECT DISTINCT v FROM VentaEntity v
            JOIN FETCH v.cliente
            JOIN FETCH v.empleado
            LEFT JOIN FETCH v.detalleVenta d
            LEFT JOIN FETCH d.producto
            WHERE (:desde IS NULL OR v.fechaVenta >= :desde)
              AND (:hasta IS NULL OR v.fechaVenta <= :hasta)
              AND (:estado IS NULL OR v.estado = :estado)
            ORDER BY v.fechaVenta DESC, v.id DESC
            """)
    List<VentaEntity> findAllFiltered(
            @Param("desde") LocalDateTime desde,
            @Param("hasta") LocalDateTime hasta,
            @Param("estado") EstadoVenta estado
    );

    @Query("""
            SELECT v FROM VentaEntity v
            JOIN FETCH v.cliente
            JOIN FETCH v.empleado
            LEFT JOIN FETCH v.detalleVenta d
            LEFT JOIN FETCH d.producto
            WHERE v.id = :id
            """)
    Optional<VentaEntity> findByIdWithDetails(@Param("id") Long id);

    @Query("""
            SELECT v FROM VentaEntity v
            JOIN FETCH v.cliente
            JOIN FETCH v.empleado
            ORDER BY v.fechaVenta DESC, v.id DESC
            """)
    List<VentaEntity> findAllRecentOrderByFechaDesc();

    long countByEstado(EstadoVenta estado);

    long countByEstadoAndFechaVentaBetween(EstadoVenta estado, LocalDateTime desde, LocalDateTime hasta);

    @Query("SELECT COALESCE(SUM(v.totalPagado), 0) FROM VentaEntity v WHERE v.estado = :estado")
    BigDecimal sumTotalPagadoByEstado(@Param("estado") EstadoVenta estado);

    @Query("SELECT COALESCE(SUM(v.totalPagado), 0) FROM VentaEntity v WHERE v.estado = :estado AND v.fechaVenta BETWEEN :desde AND :hasta")
    BigDecimal sumTotalPagadoByEstadoAndFechaBetween(
            @Param("estado") EstadoVenta estado,
            @Param("desde") LocalDateTime desde,
            @Param("hasta") LocalDateTime hasta
    );
}
