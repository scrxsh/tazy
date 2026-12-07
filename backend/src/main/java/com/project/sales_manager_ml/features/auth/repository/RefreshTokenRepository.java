package com.project.sales_manager_ml.features.auth.repository;

import com.project.sales_manager_ml.features.auth.model.RefreshTokenEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface RefreshTokenRepository extends JpaRepository<RefreshTokenEntity, Long> {
    Optional<RefreshTokenEntity> findByTokenHash(String tokenHash);

    @Modifying
    @Query("UPDATE RefreshTokenEntity r SET r.revocado = true WHERE r.familiaId = :familiaId AND r.revocado = false")
    int revokeFamily(@Param("familiaId") String familiaId);

    @Modifying
    @Query("UPDATE RefreshTokenEntity r SET r.revocado = true WHERE r.usuario.id = :usuarioId AND r.revocado = false")
    int revokeAllForUser(@Param("usuarioId") Long usuarioId);
}
