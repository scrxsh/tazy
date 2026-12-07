package com.project.sales_manager_ml.features.auth.dto;

import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @NotBlank(message = "El usuario o correo es obligatorio")
        String username,
        @NotBlank(message = "La contraseña es obligatoria")
        String password
) {}
