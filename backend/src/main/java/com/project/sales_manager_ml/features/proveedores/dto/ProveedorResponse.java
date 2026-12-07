package com.project.sales_manager_ml.features.proveedores.dto;

import java.time.Instant;

public record ProveedorResponse(
        Long id,
        String nombreEmpresa,
        String nit,
        String encargado,
        String telefono,
        String correo,
        String direccion,
        boolean activo,
        Instant createdAt
) {}
