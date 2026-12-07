package com.project.sales_manager_ml.features.auth.dto;

public record UpdateUsuarioEstadoRequest(
        boolean activo,
        boolean cuentaBloqueada
) {}
