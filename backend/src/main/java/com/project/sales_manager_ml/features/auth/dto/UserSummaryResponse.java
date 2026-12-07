package com.project.sales_manager_ml.features.auth.dto;

import java.time.Instant;
import java.util.List;

public record UserSummaryResponse(
        Long id,
        String username,
        String email,
        List<String> roles,
        boolean activo,
        boolean cuentaBloqueada,
        Long empleadoId,
        String empleadoNombre,
        Instant createdAt
) {}
