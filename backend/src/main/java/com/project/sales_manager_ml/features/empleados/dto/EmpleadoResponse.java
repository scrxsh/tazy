package com.project.sales_manager_ml.features.empleados.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.Instant;

public record EmpleadoResponse(
        Long id,
        String nombre,
        @JsonProperty("n_documento")
        Long nDocumento,
        String email,
        String telefono,
        String direccion,
        String cargo,
        boolean activo,
        Instant createdAt
) {}
