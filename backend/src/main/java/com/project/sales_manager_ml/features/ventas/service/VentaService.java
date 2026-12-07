package com.project.sales_manager_ml.features.ventas.service;

import com.project.sales_manager_ml.features.clientes.model.ClienteEntity;
import com.project.sales_manager_ml.features.clientes.repository.ClienteRepository;
import com.project.sales_manager_ml.features.empleados.model.EmpleadoEntity;
import com.project.sales_manager_ml.features.empleados.repository.EmpleadoRepository;
import com.project.sales_manager_ml.features.productos.model.ProductoEntity;
import com.project.sales_manager_ml.features.productos.repository.ProductoRepository;
import com.project.sales_manager_ml.features.ventas.dto.*;
import com.project.sales_manager_ml.features.ventas.model.DetalleVentaEntity;
import com.project.sales_manager_ml.features.ventas.model.EstadoVenta;
import com.project.sales_manager_ml.features.ventas.model.MetodoPago;
import com.project.sales_manager_ml.features.ventas.model.VentaEntity;
import com.project.sales_manager_ml.features.ventas.repository.VentaRepository;
import com.project.sales_manager_ml.shared.exception.BusinessConflictException;
import com.project.sales_manager_ml.shared.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class VentaService {

    private final VentaRepository ventaRepository;
    private final ClienteRepository clienteRepository;
    private final EmpleadoRepository empleadoRepository;
    private final ProductoRepository productoRepository;

    public List<VentaResponse> listar(LocalDateTime desde, LocalDateTime hasta, EstadoVenta estado) {
        return ventaRepository.findAllFiltered(desde, hasta, estado).stream()
                .map(VentaService::toResponse)
                .toList();
    }

    public VentaResponse obtenerPorId(Long id) {
        VentaEntity venta = ventaRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResourceNotFoundException("Venta no encontrada con ID: " + id));
        return toResponse(venta);
    }

    @Transactional
    public VentaResponse crear(CrearVentaRequest request) {
        ClienteEntity cliente = clienteRepository.findById(request.idCliente())
                .orElseThrow(() -> new ResourceNotFoundException("Cliente no encontrado con ID: " + request.idCliente()));
        if (!cliente.isActivo()) {
            throw new BusinessConflictException("El cliente seleccionado está inactivo");
        }

        EmpleadoEntity empleado = empleadoRepository.findById(request.idEmpleado())
                .orElseThrow(() -> new ResourceNotFoundException("Empleado no encontrado con ID: " + request.idEmpleado()));
        if (!empleado.isActivo()) {
            throw new BusinessConflictException("El empleado seleccionado está inactivo");
        }

        Map<Long, Integer> cantidadesPorProducto = new LinkedHashMap<>();
        for (DetalleVentaItemRequest item : request.detalles()) {
            cantidadesPorProducto.merge(item.idProducto(), item.cantidad(), Integer::sum);
        }

        LocalDateTime ahora = LocalDateTime.now();
        VentaEntity venta = VentaEntity.builder()
                .numeroFactura("TMP-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase())
                .fechaVenta(ahora)
                .metodoPago(request.metodoPago() != null ? request.metodoPago() : MetodoPago.EFECTIVO)
                .estado(EstadoVenta.COMPLETADA)
                .cliente(cliente)
                .empleado(empleado)
                .build();

        BigDecimal subtotalAcumulado = BigDecimal.ZERO;
        BigDecimal totalIvaAcumulado = BigDecimal.ZERO;
        List<DetalleVentaEntity> detalles = new ArrayList<>();

        for (var entry : cantidadesPorProducto.entrySet()) {
            Long idProducto = entry.getKey();
            int cantidad = entry.getValue();

            ProductoEntity producto = productoRepository.findByIdForUpdate(idProducto)
                    .orElseThrow(() -> new ResourceNotFoundException("Producto no encontrado con ID: " + idProducto));

            if (!producto.isActivo()) {
                throw new BusinessConflictException("El producto '" + producto.getNombre() + "' está inactivo");
            }
            if (producto.getStock() < cantidad) {
                throw new BusinessConflictException(
                        "Stock insuficiente para '" + producto.getNombre()
                                + "'. Disponible: " + producto.getStock() + ", solicitado: " + cantidad);
            }

            producto.setStock(producto.getStock() - cantidad);
            productoRepository.save(producto);

            BigDecimal precioBase = producto.getPrecio().setScale(2, RoundingMode.HALF_UP);
            BigDecimal pIva = producto.getPIva();
            BigDecimal precioUnitarioConIva = precioBase
                    .multiply(BigDecimal.ONE.add(pIva))
                    .setScale(2, RoundingMode.HALF_UP);
            BigDecimal lineaBase = precioBase
                    .multiply(BigDecimal.valueOf(cantidad))
                    .setScale(2, RoundingMode.HALF_UP);
            BigDecimal lineaIva = lineaBase
                    .multiply(pIva)
                    .setScale(2, RoundingMode.HALF_UP);
            BigDecimal lineaSubtotal = lineaBase.add(lineaIva);

            DetalleVentaEntity detalle = DetalleVentaEntity.builder()
                    .venta(venta)
                    .producto(producto)
                    .cantidad(cantidad)
                    .precioBaseUnitario(precioBase)
                    .pIvaAplicado(pIva)
                    .precioUnitario(precioUnitarioConIva)
                    .valorIva(lineaIva)
                    .subtotal(lineaSubtotal)
                    .build();

            detalles.add(detalle);
            subtotalAcumulado = subtotalAcumulado.add(lineaBase);
            totalIvaAcumulado = totalIvaAcumulado.add(lineaIva);
        }

        venta.setSubtotal(subtotalAcumulado.setScale(2, RoundingMode.HALF_UP));
        venta.setTotalIva(totalIvaAcumulado.setScale(2, RoundingMode.HALF_UP));
        venta.setTotalPagado(subtotalAcumulado.add(totalIvaAcumulado).setScale(2, RoundingMode.HALF_UP));
        venta.setDetalleVenta(detalles);

        VentaEntity guardada = ventaRepository.save(venta);
        guardada.setNumeroFactura(String.format("FEV-%d-%06d", ahora.getYear(), guardada.getId()));
        guardada = ventaRepository.save(guardada);

        return toResponse(guardada);
    }

    @Transactional
    public VentaResponse anular(Long id) {
        VentaEntity venta = ventaRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResourceNotFoundException("Venta no encontrada con ID: " + id));

        if (venta.getEstado() == EstadoVenta.ANULADA) {
            throw new BusinessConflictException("La venta ya se encuentra anulada");
        }

        for (DetalleVentaEntity detalle : venta.getDetalleVenta()) {
            ProductoEntity producto = productoRepository.findByIdForUpdate(detalle.getProducto().getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Producto no encontrado"));
            producto.setStock(producto.getStock() + detalle.getCantidad());
            productoRepository.save(producto);
        }

        venta.setEstado(EstadoVenta.ANULADA);
        return toResponse(ventaRepository.save(venta));
    }

    public static VentaResponse toResponse(VentaEntity v) {
        List<DetalleVentaResponse> detalleDtos = v.getDetalleVenta().stream()
                .map(d -> new DetalleVentaResponse(
                        d.getId(),
                        d.getProducto().getId(),
                        d.getProducto().getSku(),
                        d.getProducto().getNombre(),
                        d.getCantidad(),
                        d.getPrecioBaseUnitario(),
                        d.getPIvaAplicado(),
                        d.getPrecioUnitario(),
                        d.getValorIva(),
                        d.getSubtotal()
                ))
                .toList();

        return new VentaResponse(
                v.getId(),
                v.getNumeroFactura(),
                v.getFechaVenta(),
                v.getSubtotal(),
                v.getTotalIva(),
                v.getTotalPagado(),
                v.getMetodoPago(),
                v.getEstado(),
                v.getCliente().getId(),
                v.getCliente().getNombre(),
                v.getCliente().getNDocumento(),
                v.getEmpleado().getId(),
                v.getEmpleado().getNombre(),
                detalleDtos
        );
    }
}
