package com.project.sales_manager_ml.features.auth.dto;

import com.project.sales_manager_ml.features.auth.model.RoleName;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "El username es obligatorio")
        @Size(min = 3, max = 60, message = "El username debe tener entre 3 y 60 caracteres")
        @Pattern(regexp = "^[a-zA-Z0-9._-]+$", message = "El username solo admite letras, números, punto, guión y guión bajo")
        String username,
        @NotBlank(message = "El correo es obligatorio")
        @Email(message = "El correo debe tener un formato válido")
        @Size(max = 100, message = "El correo no puede superar 100 caracteres")
        String email,
        @NotBlank(message = "La contraseña es obligatoria")
        @Size(min = 8, max = 100, message = "La contraseña debe tener entre 8 y 100 caracteres")
        String password,
        RoleName rol
) {
    public RegisterRequest(String username, String email, String password) {
        this(username, email, password, null);
    }
}
