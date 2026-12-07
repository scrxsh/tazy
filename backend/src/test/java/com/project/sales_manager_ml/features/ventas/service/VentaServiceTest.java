package com.project.sales_manager_ml.features.ventas.service;

import com.project.sales_manager_ml.features.clientes.model.ClienteEntity;
import com.project.sales_manager_ml.features.clientes.repository.ClienteRepository;
import com.project.sales_manager_ml.features.empleados.model.EmpleadoEntity;
import com.project.sales_manager_ml.features.empleados.repository.EmpleadoRepository;
import com.project.sales_manager_ml.features.productos.model.ProductoEntity;
import com.project.sales_manager_ml.features.productos.repository.ProductoRepository;
import com.project.sales_manager_ml.features.ventas.dto.CrearVentaRequest;
import com.project.sales_manager_ml.features.ventas.dto.DetalleVentaItemRequest;
import com.project.sales_manager_ml.features.ventas.dto.VentaResponse;
import com.project.sales_manager_ml.features.ventas.model.DetalleVentaEntity;
import com.project.sales_manager_ml.features.ventas.model.EstadoVenta;
import com.project.sales_manager_ml.features.ventas.model.MetodoPago;
import com.project.sales_manager_ml.features.ventas.model.VentaEntity;
import com.project.sales_manager_ml.features.ventas.repository.VentaRepository;
import com.project.sales_manager_ml.shared.exception.BusinessConflictException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class VentaServiceTest {

    @Mock
    private VentaRepository ventaRepository;
    @Mock
    private ClienteRepository clienteRepository;
    @Mock
    private EmpleadoRepository empleadoRepository;
    @Mock
    private ProductoRepository productoRepository;

    private VentaService ventaService;

    @BeforeEach
    void setUp() {
        ventaService = new VentaService(ventaRepository, clienteRepository, empleadoRepository, productoRepository);
    }

    @Test
    void crearCalculaIvaSinDuplicarYDescuentaStock() {
        ClienteEntity cliente = ClienteEntity.builder()
                .id(1L).nombre("Ana").nDocumento(10530001L).activo(true).build();
        EmpleadoEntity empleado = EmpleadoEntity.builder()
                .id(2L).nombre("Luis").nDocumento(10530002L).activo(true).build();
        ProductoEntity producto = ProductoEntity.builder()
                .id(10L)
                .sku("CAM-001")
                .nombre("Camisa Lino")
                .color("Blanco")
                .precio(new BigDecimal("100000.00"))
                .pIva(new BigDecimal("0.1900"))
                .precioFinal(new BigDecimal("119000.00"))
                .stock(10)
                .tipo("Camisa")
                .talla("M")
                .imgPrenda("camisa.png")
                .activo(true)
                .build();

        when(clienteRepository.findById(1L)).thenReturn(Optional.of(cliente));
        when(empleadoRepository.findById(2L)).thenReturn(Optional.of(empleado));
        when(productoRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(producto));
        when(productoRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(ventaRepository.save(any())).thenAnswer(inv -> {
            VentaEntity v = inv.getArgument(0);
            if (v.getId() == null) {
                v.setId(42L);
            }
            return v;
        });

        CrearVentaRequest request = new CrearVentaRequest(
                1L,
                2L,
                MetodoPago.TRANSFERENCIA,
                List.of(new DetalleVentaItemRequest(10L, 2))
        );

        VentaResponse response = ventaService.crear(request);

        // 2 * 100,000 = 200,000 base; 19% = 38,000 IVA; total = 238,000 (NO doble IVA)
        assertEquals(new BigDecimal("200000.00"), response.subtotal());
        assertEquals(new BigDecimal("38000.00"), response.totalIva());
        assertEquals(new BigDecimal("238000.00"), response.totalPagado());
        assertEquals(8, producto.getStock());
        assertTrue(response.numeroFactura().endsWith("-000042"));
        assertEquals(EstadoVenta.COMPLETADA, response.estado());
    }

    @Test
    void crearRechazaStockInsuficienteYNoGuardaVenta() {
        ClienteEntity cliente = ClienteEntity.builder().id(1L).nombre("Ana").activo(true).build();
        EmpleadoEntity empleado = EmpleadoEntity.builder().id(2L).nombre("Luis").activo(true).build();
        ProductoEntity producto = ProductoEntity.builder()
                .id(10L)
                .nombre("Jean Slim")
                .precio(new BigDecimal("120000.00"))
                .pIva(new BigDecimal("0.1900"))
                .stock(3)
                .activo(true)
                .build();

        when(clienteRepository.findById(1L)).thenReturn(Optional.of(cliente));
        when(empleadoRepository.findById(2L)).thenReturn(Optional.of(empleado));
        when(productoRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(producto));

        CrearVentaRequest request = new CrearVentaRequest(
                1L,
                2L,
                MetodoPago.EFECTIVO,
                List.of(
                        new DetalleVentaItemRequest(10L, 2),
                        new DetalleVentaItemRequest(10L, 2)
                )
        );

        assertThrows(BusinessConflictException.class, () -> ventaService.crear(request));
        assertEquals(3, producto.getStock());
        verify(ventaRepository, never()).save(any());
    }

    @Test
    void anularRestauraStockYRechazaDobleAnulacion() {
        ClienteEntity cliente = ClienteEntity.builder().id(1L).nombre("Ana").nDocumento(111L).build();
        EmpleadoEntity empleado = EmpleadoEntity.builder().id(2L).nombre("Luis").build();
        ProductoEntity producto = ProductoEntity.builder().id(10L).sku("S1").nombre("Chaqueta").stock(5).build();
        VentaEntity venta = VentaEntity.builder()
                .id(7L)
                .numeroFactura("FEV-2026-000007")
                .estado(EstadoVenta.COMPLETADA)
                .cliente(cliente)
                .empleado(empleado)
                .subtotal(new BigDecimal("100.00"))
                .totalIva(new BigDecimal("19.00"))
                .totalPagado(new BigDecimal("119.00"))
                .build();
        venta.setDetalleVenta(List.of(
                DetalleVentaEntity.builder()
                        .id(1L)
                        .venta(venta)
                        .producto(producto)
                        .cantidad(3)
                        .precioBaseUnitario(new BigDecimal("100.00"))
                        .pIvaAplicado(new BigDecimal("0.1900"))
                        .precioUnitario(new BigDecimal("119.00"))
                        .valorIva(new BigDecimal("19.00"))
                        .subtotal(new BigDecimal("119.00"))
                        .build()
        ));

        when(ventaRepository.findByIdWithDetails(7L)).thenReturn(Optional.of(venta));
        when(productoRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(producto));
        when(productoRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(ventaRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        VentaResponse anulada = ventaService.anular(7L);

        assertEquals(EstadoVenta.ANULADA, anulada.estado());
        assertEquals(8, producto.getStock());

        assertThrows(BusinessConflictException.class, () -> ventaService.anular(7L));
    }
}
