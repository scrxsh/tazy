package com.project.sales_manager_ml.features.empleados.repository;

import com.project.sales_manager_ml.features.empleados.model.EmpleadoEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface EmpleadoRepository extends JpaRepository<EmpleadoEntity, Long> {
    List<EmpleadoEntity> findAllByActivoTrueOrderByNombreAsc();

    List<EmpleadoEntity> findAllByOrderByIdDesc();

    Optional<EmpleadoEntity> findByEmailIgnoreCase(String email);

    @Query("SELECT CASE WHEN COUNT(e) > 0 THEN true ELSE false END FROM EmpleadoEntity e WHERE e.nDocumento = :nDocumento")
    boolean existsByNDocumento(@Param("nDocumento") Long nDocumento);

    boolean existsByEmailIgnoreCase(String email);

    @Query("SELECT CASE WHEN COUNT(e) > 0 THEN true ELSE false END FROM EmpleadoEntity e WHERE e.nDocumento = :nDocumento AND e.id <> :id")
    boolean existsByNDocumentoAndIdNot(@Param("nDocumento") Long nDocumento, @Param("id") Long id);

    boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);

    @Query("""
            SELECT e FROM EmpleadoEntity e
            WHERE e.activo = true
              AND (LOWER(e.nombre) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(e.email) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR CAST(e.nDocumento AS string) LIKE CONCAT('%', :q, '%'))
            ORDER BY e.nombre ASC
            """)
    List<EmpleadoEntity> searchActive(@Param("q") String q);
}
