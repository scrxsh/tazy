package com.project.sales_manager_ml.features.productos.model;

import com.project.sales_manager_ml.features.proveedores.model.ProveedorEntity;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Entity
@Table(name = "productos")
public class ProductoEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String sku;

    @Column(name = "img_prenda", nullable = false, length = 255)
    private String imgPrenda;

    @Column(nullable = false, length = 100)
    private String nombre;

    @Column(nullable = false, length = 45)
    private String color;

    @Column(length = 400)
    private String descripcion;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal precio;

    @Builder.Default
    @Column(name = "p_iva", nullable = false, precision = 5, scale = 4)
    private BigDecimal pIva = new BigDecimal("0.1900");

    @Column(name = "precio_final", nullable = false, precision = 12, scale = 2)
    private BigDecimal precioFinal;

    @Column(nullable = false)
    private Integer stock;

    @Builder.Default
    @Column(name = "stock_minimo", nullable = false)
    private Integer stockMinimo = 5;

    @Column(nullable = false, length = 40)
    private String tipo;

    @Column(nullable = false, length = 10)
    private String talla;

    @Builder.Default
    @Column(nullable = false)
    private boolean activo = true;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_proveedor")
    private ProveedorEntity proveedor;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    public void calcularPrecioFinal() {
        if (precio != null && pIva != null) {
            this.precioFinal = precio
                    .multiply(BigDecimal.ONE.add(pIva))
                    .setScale(2, RoundingMode.HALF_UP);
        }
    }
}
