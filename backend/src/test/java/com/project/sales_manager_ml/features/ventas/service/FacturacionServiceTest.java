package com.project.sales_manager_ml.features.ventas.service;

import com.project.sales_manager_ml.features.clientes.model.ClienteEntity;
import com.project.sales_manager_ml.features.empleados.model.EmpleadoEntity;
import com.project.sales_manager_ml.features.productos.model.ProductoEntity;
import com.project.sales_manager_ml.features.ventas.model.DetalleVentaEntity;
import com.project.sales_manager_ml.features.ventas.model.VentaEntity;
import com.project.sales_manager_ml.features.ventas.repository.VentaRepository;
import com.project.sales_manager_ml.shared.exception.ResourceNotFoundException;
import net.sf.jasperreports.engine.data.JRBeanCollectionDataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FacturacionServiceTest {

    @Mock
    private VentaRepository ventaRepository;

    @Test
    void construyePayloadExactoCompatibleConJasperFacturaVenta() {
        FacturacionService service = new FacturacionService(ventaRepository);

        ClienteEntity cliente = ClienteEntity.builder()
                .id(1L).nombre("María Pérez").nDocumento(1053888999L)
                .telefono("3101234567").email("maria@correo.com").build();
        EmpleadoEntity empleado = EmpleadoEntity.builder()
                .id(2L).nombre("Carlos Vendedor").build();
        ProductoEntity producto = ProductoEntity.builder()
                .id(3L).nombre("Chaqueta Denim").precio(new BigDecimal("150000.00"))
                .pIva(new BigDecimal("0.1900")).build();

        VentaEntity venta = VentaEntity.builder()
                .id(99L)
                .fechaVenta(LocalDateTime.of(2026, 12, 4, 15, 30))
                .subtotal(new BigDecimal("300000.00"))
                .totalIva(new BigDecimal("57000.00"))
                .totalPagado(new BigDecimal("357000.00"))
                .cliente(cliente)
                .empleado(empleado)
                .build();
        venta.setDetalleVenta(List.of(
                DetalleVentaEntity.builder()
                        .id(10L)
                        .venta(venta)
                        .producto(producto)
                        .cantidad(2)
                        .precioBaseUnitario(new BigDecimal("150000.00"))
                        .pIvaAplicado(new BigDecimal("0.1900"))
                        .precioUnitario(new BigDecimal("178500.00"))
                        .valorIva(new BigDecimal("57000.00"))
                        .subtotal(new BigDecimal("357000.00"))
                        .build()
        ));

        FacturacionService.ReportPayload payload = service.buildReportPayload(venta);

        assertInstanceOf(JRBeanCollectionDataSource.class, payload.parameters().get("ds"));
        assertEquals(1, payload.ventas().size());

        Map<String, Object> ventaMap = payload.ventas().get(0);
        assertEquals(99L, ventaMap.get("id"));
        assertInstanceOf(Date.class, ventaMap.get("fechaVenta"));
        assertEquals(57000.0f, (Float) ventaMap.get("valorTotalIva"), 0.01f);
        assertEquals(357000.0f, (Float) ventaMap.get("totalPagado"), 0.01f);

        @SuppressWarnings("unchecked")
        Map<String, Object> clienteMap = (Map<String, Object>) ventaMap.get("cliente");
        assertEquals(1053888999L, clienteMap.get("NDocumento"));
        assertEquals("María Pérez", clienteMap.get("nombre"));

        Map<String, Object> detalle = payload.detallesReporte().get(0);
        assertEquals(2, detalle.get("unidades"));
        @SuppressWarnings("unchecked")
        Map<String, Object> prodMap = (Map<String, Object>) detalle.get("producto");
        assertEquals(150000.0f, (Float) prodMap.get("precio"), 0.01f);
        assertEquals(0.19f, (Float) prodMap.get("PIva"), 0.0001f);
    }

    @Test
    void exportarFacturaLanzaNotFoundSiVentaNoExiste() {
        FacturacionService service = new FacturacionService(ventaRepository);
        when(ventaRepository.findByIdWithDetails(999L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.exportarFacturaVenta(999L));
    }
}
