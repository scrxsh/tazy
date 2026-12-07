package com.project.sales_manager_ml.features.auth.repository;

import com.project.sales_manager_ml.features.auth.model.RolEntity;
import com.project.sales_manager_ml.features.auth.model.RoleName;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RolRepository extends JpaRepository<RolEntity, Long> {
    Optional<RolEntity> findByNombre(RoleName nombre);
}
