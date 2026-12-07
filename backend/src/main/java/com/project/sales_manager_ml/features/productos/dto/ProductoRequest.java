package com.project.sales_manager_ml.features.productos.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record ProductoRequest(
        @Size(max = 40, message = "El SKU no puede superar 40 caracteres")
        String sku,
        @NotBlank(message = "El nombre del producto es obligatorio")
        @Size(max = 100, message = "El nombre no puede superar 100 caracteres")
        String nombre,
        @NotBlank(message = "El color es obligatorio")
        @Size(max = 45, message = "El color no puede superar 45 caracteres")
        String color,
        @Size(max = 400, message = "La descripción no puede superar 400 caracteres")
        String descripcion,
        @NotNull(message = "El precio base es obligatorio")
        @DecimalMin(value = "0.01", message = "El precio base debe ser mayor a 0")
        BigDecimal precio,
        @NotNull(message = "El porcentaje de IVA es obligatorio")
        @DecimalMin(value = "0.0", message = "El IVA no puede ser negativo")
        @DecimalMax(value = "1.0", message = "El IVA debe estar entre 0 y 1 (ej. 0.19)")
        BigDecimal pIva,
        @NotNull(message = "El stock es obligatorio")
        @Min(value = 0, message = "El stock no puede ser negativo")
        Integer stock,
        @Min(value = 0, message = "El stock mínimo no puede ser negativo")
        Integer stockMinimo,
        @NotBlank(message = "El tipo de prenda es obligatorio")
        @Size(max = 40, message = "El tipo no puede superar 40 caracteres")
        String tipo,
        @NotBlank(message = "La talla es obligatoria")
        @Size(max = 10, message = "La talla no puede superar 10 caracteres")
        String talla,
        Long idProveedor
) {}
