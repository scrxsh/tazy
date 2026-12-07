package com.project.sales_manager_ml.features.proveedores.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ProveedorRequest(
        @NotBlank(message = "El nombre de la empresa es obligatorio")
        @Size(max = 100, message = "El nombre de la empresa no puede superar 100 caracteres")
        String nombreEmpresa,
        @Size(max = 30, message = "El NIT no puede superar 30 caracteres")
        String nit,
        @NotBlank(message = "El nombre del encargado es obligatorio")
        @Size(max = 100, message = "El encargado no puede superar 100 caracteres")
        String encargado,
        @Pattern(regexp = "^$|^[0-9+\\-\\s]{7,15}$", message = "Teléfono inválido (7 a 15 dígitos)")
        String telefono,
        @NotBlank(message = "El correo es obligatorio")
        @Email(message = "Formato de correo inválido")
        @Size(max = 100, message = "El correo no puede superar 100 caracteres")
        String correo,
        @NotBlank(message = "La dirección es obligatoria")
        @Size(max = 120, message = "La dirección no puede superar 120 caracteres")
        String direccion
) {}
