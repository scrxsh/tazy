package com.project.sales_manager_ml.features.auth.dto;

import jakarta.validation.constraints.*;

import java.util.Set;

public record CreateUsuarioRequest(
        @NotBlank(message = "El username es obligatorio")
        @Size(min = 3, max = 60, message = "El username debe tener entre 3 y 60 caracteres")
        @Pattern(regexp = "^[a-zA-Z0-9._-]+$", message = "El username solo admite letras, números, punto, guión y guión bajo")
        String username,
        @NotBlank(message = "El correo es obligatorio")
        @Email(message = "El correo debe tener un formato válido")
        @Size(max = 100)
        String email,
        @NotBlank(message = "La contraseña es obligatoria")
        @Size(min = 8, max = 100, message = "La contraseña debe tener entre 8 y 100 caracteres")
        String password,
        @NotEmpty(message = "Debe asignar al menos un rol")
        Set<String> roles,
        Long empleadoId
) {}
