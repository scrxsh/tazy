package com.project.sales_manager_ml.features.empleados.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.*;

public record EmpleadoRequest(
        @NotBlank(message = "El nombre es obligatorio")
        @Size(max = 100, message = "El nombre no puede superar 100 caracteres")
        String nombre,
        @NotNull(message = "El número de documento es obligatorio")
        @Positive(message = "El número de documento debe ser positivo")
        @JsonProperty("n_documento")
        Long nDocumento,
        @NotBlank(message = "El correo es obligatorio")
        @Email(message = "Formato de correo inválido")
        @Size(max = 100, message = "El correo no puede superar 100 caracteres")
        String email,
        @NotBlank(message = "El teléfono es obligatorio")
        @Pattern(regexp = "^[0-9+\\-\\s]{7,15}$", message = "Teléfono inválido (7 a 15 dígitos)")
        String telefono,
        @NotBlank(message = "La dirección es obligatoria")
        @Size(max = 120, message = "La dirección no puede superar 120 caracteres")
        String direccion,
        @Size(max = 60, message = "El cargo no puede superar 60 caracteres")
        String cargo
) {}
