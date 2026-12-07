package com.project.sales_manager_ml.predictionModules;

import com.project.sales_manager_ml.features.ventas.model.DetalleVentaEntity;
import com.project.sales_manager_ml.features.ventas.model.EstadoVenta;
import com.project.sales_manager_ml.features.ventas.model.VentaEntity;
import com.project.sales_manager_ml.features.ventas.repository.DetalleVentaRepository;
import com.project.sales_manager_ml.features.ventas.repository.VentaRepository;
import org.nd4j.linalg.api.ndarray.INDArray;
import org.nd4j.linalg.factory.Nd4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
public class VentaDataService {

    @Autowired
    VentaRepository ventaRepository;
    @Autowired
    DetalleVentaRepository detalleVentaRepository;

    public INDArray cargarVentas() {
        List<VentaEntity> ventas = ventaRepository.findAll();

        if (ventas.isEmpty()) {
            throw new IllegalStateException("No hay ninguna venta registrada");
        }

        List<double[]> filas = new ArrayList<>();
        for (VentaEntity venta : ventas) {
            if (venta.getEstado() == EstadoVenta.ANULADA) {
                continue;
            }
            List<DetalleVentaEntity> detalles = detalleVentaRepository.findByVentaId(venta.getId());
            for (DetalleVentaEntity detalle : detalles) {
                filas.add(new double[]{venta.getTotalPagado().doubleValue(), detalle.getCantidad()});
            }
        }

        if (filas.isEmpty()) {
            throw new IllegalStateException("No hay datos disponibles en detalles");
        }

        double[][] datos = filas.toArray(new double[0][]);

        return Nd4j.create(datos);
    }
}
