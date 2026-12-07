package com.project.sales_manager_ml.features.dashboard.service;

import com.project.sales_manager_ml.features.clientes.repository.ClienteRepository;
import com.project.sales_manager_ml.features.dashboard.dto.DashboardResumenResponse;
import com.project.sales_manager_ml.features.dashboard.dto.DashboardResumenResponse.TopProductoItem;
import com.project.sales_manager_ml.features.dashboard.dto.DashboardResumenResponse.VentaResumenItem;
import com.project.sales_manager_ml.features.productos.dto.ProductoResponse;
import com.project.sales_manager_ml.features.productos.repository.ProductoRepository;
import com.project.sales_manager_ml.features.productos.service.ProductoService;
import com.project.sales_manager_ml.features.ventas.model.EstadoVenta;
import com.project.sales_manager_ml.features.ventas.repository.DetalleVentaRepository;
import com.project.sales_manager_ml.features.ventas.repository.VentaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardService {

    private final VentaRepository ventaRepository;
    private final DetalleVentaRepository detalleVentaRepository;
    private final ClienteRepository clienteRepository;
    private final ProductoRepository productoRepository;
    private final ProductoService productoService;

    public DashboardResumenResponse obtenerResumen() {
        LocalDate hoy = LocalDate.now();
        LocalDateTime inicioHoy = hoy.atStartOfDay();
        LocalDateTime finHoy = hoy.atTime(LocalTime.MAX);
        LocalDateTime inicioMes = hoy.withDayOfMonth(1).atStartOfDay();

        long ventasTotales = ventaRepository.countByEstado(EstadoVenta.COMPLETADA);
        long ventasHoy = ventaRepository.countByEstadoAndFechaVentaBetween(EstadoVenta.COMPLETADA, inicioHoy, finHoy);
        BigDecimal ingresosTotales = safeMoney(ventaRepository.sumTotalPagadoByEstado(EstadoVenta.COMPLETADA));
        BigDecimal ingresosMes = safeMoney(
                ventaRepository.sumTotalPagadoByEstadoAndFechaBetween(EstadoVenta.COMPLETADA, inicioMes, finHoy)
        );
        long clientesActivos = clienteRepository.countByActivoTrue();
        long productosActivos = productoRepository.countByActivoTrue();

        List<ProductoResponse> stockBajoList = productoRepository.findLowStockActive().stream()
                .map(productoService::toResponse)
                .toList();

        List<VentaResumenItem> ultimasVentas = ventaRepository.findAllRecentOrderByFechaDesc().stream()
                .limit(5)
                .map(v -> new VentaResumenItem(
                        v.getId(),
                        v.getNumeroFactura(),
                        v.getFechaVenta(),
                        v.getCliente().getNombre(),
                        v.getEmpleado().getNombre(),
                        v.getTotalPagado(),
                        v.getMetodoPago(),
                        v.getEstado()
                ))
                .toList();

        List<TopProductoItem> topProductos = detalleVentaRepository
                .findTopProductosVendidos(EstadoVenta.COMPLETADA, PageRequest.of(0, 5))
                .stream()
                .map(p -> new TopProductoItem(
                        p.getProductoId(),
                        p.getNombre(),
                        p.getSku(),
                        p.getUnidadesVendidas() != null ? p.getUnidadesVendidas() : 0L,
                        safeMoney(p.getIngresos())
                ))
                .toList();

        return new DashboardResumenResponse(
                ventasTotales,
                ventasHoy,
                ingresosTotales,
                ingresosMes,
                clientesActivos,
                productosActivos,
                stockBajoList.size(),
                stockBajoList,
                ultimasVentas,
                topProductos
        );
    }

    private static BigDecimal safeMoney(BigDecimal value) {
        return value != null ? value : BigDecimal.ZERO;
    }
}
