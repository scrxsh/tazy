package com.project.sales_manager_ml.features.proveedores.repository;

import com.project.sales_manager_ml.features.proveedores.model.ProveedorEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ProveedorRepository extends JpaRepository<ProveedorEntity, Long> {
    List<ProveedorEntity> findAllByActivoTrueOrderByNombreEmpresaAsc();

    boolean existsByCorreoIgnoreCase(String correo);

    boolean existsByNit(String nit);

    boolean existsByCorreoIgnoreCaseAndIdNot(String correo, Long id);

    boolean existsByNitAndIdNot(String nit, Long id);

    @Query("""
            SELECT p FROM ProveedorEntity p
            WHERE p.activo = true
              AND (LOWER(p.nombreEmpresa) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(p.encargado) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(p.correo) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR (p.nit IS NOT NULL AND LOWER(p.nit) LIKE LOWER(CONCAT('%', :q, '%'))))
            ORDER BY p.nombreEmpresa ASC
            """)
    List<ProveedorEntity> searchActive(@Param("q") String q);
}
