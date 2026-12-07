package com.project.sales_manager_ml.features.clientes.repository;

import com.project.sales_manager_ml.features.clientes.model.ClienteEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ClienteRepository extends JpaRepository<ClienteEntity, Long> {
    List<ClienteEntity> findAllByActivoTrueOrderByNombreAsc();

    long countByActivoTrue();

    @Query("SELECT CASE WHEN COUNT(c) > 0 THEN true ELSE false END FROM ClienteEntity c WHERE c.nDocumento = :nDocumento")
    boolean existsByNDocumento(@Param("nDocumento") Long nDocumento);

    boolean existsByEmailIgnoreCase(String email);

    @Query("SELECT CASE WHEN COUNT(c) > 0 THEN true ELSE false END FROM ClienteEntity c WHERE c.nDocumento = :nDocumento AND c.id <> :id")
    boolean existsByNDocumentoAndIdNot(@Param("nDocumento") Long nDocumento, @Param("id") Long id);

    boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);

    @Query("""
            SELECT c FROM ClienteEntity c
            WHERE c.activo = true
              AND (LOWER(c.nombre) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(c.email) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR CAST(c.nDocumento AS string) LIKE CONCAT('%', :q, '%'))
            ORDER BY c.nombre ASC
            """)
    List<ClienteEntity> searchActive(@Param("q") String q);
}
