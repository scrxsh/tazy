package com.project.sales_manager_ml.features.auth.repository;

import com.project.sales_manager_ml.features.auth.model.RoleName;
import com.project.sales_manager_ml.features.auth.model.UsuarioEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<UsuarioEntity, Long> {
    Optional<UsuarioEntity> findByUsernameIgnoreCase(String username);

    Optional<UsuarioEntity> findByEmailIgnoreCase(String email);

    @Query("SELECT u FROM UsuarioEntity u WHERE LOWER(u.username) = LOWER(:login) OR LOWER(u.email) = LOWER(:login)")
    Optional<UsuarioEntity> findByUsernameOrEmailIgnoreCase(@Param("login") String login);

    boolean existsByUsernameIgnoreCase(String username);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByEmpleadoId(Long empleadoId);

    boolean existsByRolesNombre(RoleName nombre);
}
