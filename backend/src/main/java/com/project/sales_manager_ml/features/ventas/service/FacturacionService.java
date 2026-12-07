package com.project.sales_manager_ml.features.ventas.service;

import com.project.sales_manager_ml.features.ventas.model.DetalleVentaEntity;
import com.project.sales_manager_ml.features.ventas.model.VentaEntity;
import com.project.sales_manager_ml.features.ventas.repository.VentaRepository;
import com.project.sales_manager_ml.shared.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import net.sf.jasperreports.engine.JRException;
import net.sf.jasperreports.engine.JasperExportManager;
import net.sf.jasperreports.engine.JasperFillManager;
import net.sf.jasperreports.engine.JasperPrint;
import net.sf.jasperreports.engine.JasperReport;
import net.sf.jasperreports.engine.data.JRBeanCollectionDataSource;
import net.sf.jasperreports.engine.util.JRLoader;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.math.BigDecimal;
import java.time.ZoneId;
import java.util.*;

@Service
@RequiredArgsConstructor
public class FacturacionService {

    private final VentaRepository ventaRepository;

    @Transactional(readOnly = true)
    public byte[] exportarFacturaVenta(Long id) throws JRException {
        VentaEntity venta = ventaRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResourceNotFoundException("Venta no encontrada con ID: " + id));

        ReportPayload payload = buildReportPayload(venta);

        InputStream reportStream = getClass().getResourceAsStream("/reports/factura_venta.jasper");
        if (reportStream == null) {
            throw new JRException("No se encontró la plantilla /reports/factura_venta.jasper");
        }
        JasperReport jasperReport = (JasperReport) JRLoader.loadObject(reportStream);
        JasperPrint jasperPrint = JasperFillManager.fillReport(
                jasperReport,
                payload.parameters(),
                new JRBeanCollectionDataSource(payload.ventas())
        );

        return JasperExportManager.exportReportToPdf(jasperPrint);
    }

    public ReportPayload buildReportPayload(VentaEntity venta) {
        List<Map<String, Object>> detallesReporte = new ArrayList<>();

        for (DetalleVentaEntity detalle : venta.getDetalleVenta()) {
            Map<String, Object> item = new HashMap<>();
            Map<String, Object> producto = new HashMap<>();
            BigDecimal precioBase = detalle.getPrecioBaseUnitario() != null
                    ? detalle.getPrecioBaseUnitario()
                    : detalle.getProducto().getPrecio();
            BigDecimal pIva = detalle.getPIvaAplicado() != null
                    ? detalle.getPIvaAplicado()
                    : detalle.getProducto().getPIva();

            producto.put("nombre", detalle.getProducto().getNombre());
            producto.put("precio", precioBase.floatValue());
            producto.put("PIva", pIva.floatValue());

            float subtotalSinIva = precioBase.floatValue() * detalle.getCantidad();
            float valorIva = detalle.getValorIva() != null
                    ? detalle.getValorIva().floatValue()
                    : precioBase.floatValue() * pIva.floatValue() * detalle.getCantidad();
            float subtotal = detalle.getSubtotal() != null
                    ? detalle.getSubtotal().floatValue()
                    : subtotalSinIva + valorIva;

            item.put("producto", producto);
            item.put("unidades", detalle.getCantidad());
            item.put("subtotalSinIva", subtotalSinIva);
            item.put("valorIva", valorIva);
            item.put("subtotal", subtotal);

            detallesReporte.add(item);
        }

        Map<String, Object> parameters = new HashMap<>();
        parameters.put("ds", new JRBeanCollectionDataSource(detallesReporte));

        Map<String, Object> cliente = new HashMap<>();
        cliente.put("nombre", venta.getCliente().getNombre());
        cliente.put("NDocumento", venta.getCliente().getNDocumento());
        cliente.put("telefono", venta.getCliente().getTelefono());
        cliente.put("email", venta.getCliente().getEmail());

        Map<String, Object> empleado = new HashMap<>();
        empleado.put("nombre", venta.getEmpleado().getNombre());

        Date fechaDate = Date.from(venta.getFechaVenta().atZone(ZoneId.systemDefault()).toInstant());

        Map<String, Object> ventaMap = new HashMap<>();
        ventaMap.put("id", venta.getId());
        ventaMap.put("cliente", cliente);
        ventaMap.put("empleado", empleado);
        ventaMap.put("fechaVenta", fechaDate);
        ventaMap.put("valorTotalIva", venta.getTotalIva().floatValue());
        ventaMap.put("totalPagado", venta.getTotalPagado().floatValue());

        return new ReportPayload(parameters, List.of(ventaMap), detallesReporte);
    }

    public record ReportPayload(
            Map<String, Object> parameters,
            List<Map<String, Object>> ventas,
            List<Map<String, Object>> detallesReporte
    ) {}
}
