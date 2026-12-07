package com.project.sales_manager_ml.features.productos.repository;

import com.project.sales_manager_ml.features.productos.model.ProductoEntity;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductoRepository extends JpaRepository<ProductoEntity, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM ProductoEntity p WHERE p.id = :id")
    Optional<ProductoEntity> findByIdForUpdate(@Param("id") Long id);

    @Query("SELECT p FROM ProductoEntity p LEFT JOIN FETCH p.proveedor WHERE p.id = :id")
    Optional<ProductoEntity> findByIdWithProveedor(@Param("id") Long id);

    @Query("""
            SELECT p FROM ProductoEntity p
            LEFT JOIN FETCH p.proveedor
            WHERE (:soloActivos = false OR p.activo = true)
              AND (:q IS NULL OR LOWER(p.nombre) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(p.sku) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(p.color) LIKE LOWER(CONCAT('%', :q, '%')))
              AND (:tipo IS NULL OR LOWER(p.tipo) = LOWER(:tipo))
              AND (:stockBajo = false OR p.stock <= p.stockMinimo)
            ORDER BY p.id DESC
            """)
    List<ProductoEntity> searchWithFilters(
            @Param("q") String q,
            @Param("tipo") String tipo,
            @Param("stockBajo") boolean stockBajo,
            @Param("soloActivos") boolean soloActivos
    );

    @Query("""
            SELECT p FROM ProductoEntity p
            LEFT JOIN FETCH p.proveedor
            WHERE p.activo = true AND p.stock <= p.stockMinimo
            ORDER BY p.stock ASC, p.nombre ASC
            """)
    List<ProductoEntity> findLowStockActive();

    long countByActivoTrue();

    boolean existsBySkuIgnoreCase(String sku);

    boolean existsBySkuIgnoreCaseAndIdNot(String sku, Long id);
}
