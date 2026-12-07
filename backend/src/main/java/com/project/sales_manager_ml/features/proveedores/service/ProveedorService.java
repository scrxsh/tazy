package com.project.sales_manager_ml.features.proveedores.service;

import com.project.sales_manager_ml.features.proveedores.dto.ProveedorRequest;
import com.project.sales_manager_ml.features.proveedores.dto.ProveedorResponse;
import com.project.sales_manager_ml.features.proveedores.model.ProveedorEntity;
import com.project.sales_manager_ml.features.proveedores.repository.ProveedorRepository;
import com.project.sales_manager_ml.shared.exception.BusinessConflictException;
import com.project.sales_manager_ml.shared.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProveedorService {

    private final ProveedorRepository proveedorRepository;

    public List<ProveedorResponse> listar(String q) {
        List<ProveedorEntity> proveedores = (q != null && !q.isBlank())
                ? proveedorRepository.searchActive(q.trim())
                : proveedorRepository.findAllByActivoTrueOrderByNombreEmpresaAsc();
        return proveedores.stream().map(ProveedorService::toResponse).toList();
    }

    public ProveedorResponse obtenerPorId(Long id) {
        ProveedorEntity proveedor = proveedorRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Proveedor no encontrado con ID: " + id));
        return toResponse(proveedor);
    }

    @Transactional
    public ProveedorResponse crear(ProveedorRequest request) {
        String correo = request.correo().trim().toLowerCase();
        String nit = normalizeBlank(request.nit());

        if (proveedorRepository.existsByCorreoIgnoreCase(correo)) {
            throw new BusinessConflictException("Ya existe un proveedor con ese correo electrónico");
        }
        if (nit != null && proveedorRepository.existsByNit(nit)) {
            throw new BusinessConflictException("Ya existe un proveedor con ese NIT");
        }

        ProveedorEntity entity = ProveedorEntity.builder()
                .nombreEmpresa(request.nombreEmpresa().trim())
                .nit(nit)
                .encargado(request.encargado().trim())
                .telefono(normalizeBlank(request.telefono()))
                .correo(correo)
                .direccion(request.direccion().trim())
                .activo(true)
                .build();

        return toResponse(proveedorRepository.save(entity));
    }

    @Transactional
    public ProveedorResponse actualizar(Long id, ProveedorRequest request) {
        ProveedorEntity proveedor = proveedorRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Proveedor no encontrado con ID: " + id));

        String correo = request.correo().trim().toLowerCase();
        String nit = normalizeBlank(request.nit());

        if (proveedorRepository.existsByCorreoIgnoreCaseAndIdNot(correo, id)) {
            throw new BusinessConflictException("Otro proveedor ya tiene registrado ese correo electrónico");
        }
        if (nit != null && proveedorRepository.existsByNitAndIdNot(nit, id)) {
            throw new BusinessConflictException("Otro proveedor ya tiene registrado ese NIT");
        }

        proveedor.setNombreEmpresa(request.nombreEmpresa().trim());
        proveedor.setNit(nit);
        proveedor.setEncargado(request.encargado().trim());
        proveedor.setTelefono(normalizeBlank(request.telefono()));
        proveedor.setCorreo(correo);
        proveedor.setDireccion(request.direccion().trim());

        return toResponse(proveedorRepository.save(proveedor));
    }

    @Transactional
    public void eliminar(Long id) {
        ProveedorEntity proveedor = proveedorRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Proveedor no encontrado con ID: " + id));
        proveedor.setActivo(false);
        proveedorRepository.save(proveedor);
    }

    public static ProveedorResponse toResponse(ProveedorEntity p) {
        return new ProveedorResponse(
                p.getId(),
                p.getNombreEmpresa(),
                p.getNit(),
                p.getEncargado(),
                p.getTelefono(),
                p.getCorreo(),
                p.getDireccion(),
                p.isActivo(),
                p.getCreatedAt()
        );
    }

    private static String normalizeBlank(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
