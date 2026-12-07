package com.project.sales_manager_ml.features.ventas.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.project.sales_manager_ml.features.ventas.model.MetodoPago;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record CrearVentaRequest(
        @NotNull(message = "El cliente es obligatorio")
        @JsonProperty("id_cliente")
        Long idCliente,
        @NotNull(message = "El empleado es obligatorio")
        @JsonProperty("id_empleado")
        Long idEmpleado,
        @JsonProperty("metodo_pago")
        MetodoPago metodoPago,
        @NotEmpty(message = "La venta debe incluir al menos un producto")
        List<@Valid DetalleVentaItemRequest> detalles
) {}
