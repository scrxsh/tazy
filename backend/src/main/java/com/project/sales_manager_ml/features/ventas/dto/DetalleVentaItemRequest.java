package com.project.sales_manager_ml.features.ventas.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record DetalleVentaItemRequest(
        @NotNull(message = "El ID del producto es obligatorio")
        @JsonProperty("id_producto")
        Long idProducto,
        @NotNull(message = "La cantidad es obligatoria")
        @Min(value = 1, message = "La cantidad debe ser al menos 1")
        Integer cantidad
) {}
