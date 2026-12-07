package com.project.sales_manager_ml.features.ventas.model;

import com.project.sales_manager_ml.features.productos.model.ProductoEntity;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Entity
@Table(name = "detalle_venta")
public class DetalleVentaEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_venta", nullable = false)
    private VentaEntity venta;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_producto", nullable = false)
    private ProductoEntity producto;

    @Column(nullable = false)
    private Integer cantidad;

    @Column(name = "precio_base_unitario", nullable = false, precision = 12, scale = 2)
    private BigDecimal precioBaseUnitario;

    @Column(name = "p_iva_aplicado", nullable = false, precision = 5, scale = 4)
    private BigDecimal pIvaAplicado;

    @Column(name = "precio_unitario", nullable = false, precision = 12, scale = 2)
    private BigDecimal precioUnitario;

    @Column(name = "valor_iva", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorIva;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal subtotal;
}
