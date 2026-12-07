package com.project.sales_manager_ml.features.auth.dto;

import jakarta.validation.constraints.NotEmpty;

import java.util.Set;

public record UpdateUsuarioRolesRequest(
        @NotEmpty(message = "Debe asignar al menos un rol")
        Set<String> roles
) {}
