package com.project.sales_manager_ml.features.empleados.service;

import com.project.sales_manager_ml.features.empleados.dto.EmpleadoRequest;
import com.project.sales_manager_ml.features.empleados.dto.EmpleadoResponse;
import com.project.sales_manager_ml.features.empleados.model.EmpleadoEntity;
import com.project.sales_manager_ml.features.empleados.repository.EmpleadoRepository;
import com.project.sales_manager_ml.shared.exception.BusinessConflictException;
import com.project.sales_manager_ml.shared.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class EmpleadoService {

    private final EmpleadoRepository empleadoRepository;

    public List<EmpleadoResponse> listar(String q) {
        List<EmpleadoEntity> empleados = (q != null && !q.isBlank())
                ? empleadoRepository.searchActive(q.trim())
                : empleadoRepository.findAllByActivoTrueOrderByNombreAsc();
        return empleados.stream().map(EmpleadoService::toResponse).toList();
    }

    public EmpleadoResponse obtenerPorId(Long id) {
        EmpleadoEntity empleado = empleadoRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Empleado no encontrado con ID: " + id));
        return toResponse(empleado);
    }

    @Transactional
    public EmpleadoResponse crear(EmpleadoRequest request) {
        String email = request.email().trim().toLowerCase();
        if (empleadoRepository.existsByNDocumento(request.nDocumento())) {
            throw new BusinessConflictException("Ya existe un empleado con ese número de documento");
        }
        if (empleadoRepository.existsByEmailIgnoreCase(email)) {
            throw new BusinessConflictException("Ya existe un empleado con ese correo electrónico");
        }

        EmpleadoEntity entity = EmpleadoEntity.builder()
                .nombre(request.nombre().trim())
                .nDocumento(request.nDocumento())
                .email(email)
                .telefono(request.telefono().trim())
                .direccion(request.direccion().trim())
                .cargo(request.cargo() != null && !request.cargo().isBlank() ? request.cargo().trim() : "Vendedor")
                .activo(true)
                .build();

        return toResponse(empleadoRepository.save(entity));
    }

    @Transactional
    public EmpleadoResponse actualizar(Long id, EmpleadoRequest request) {
        EmpleadoEntity empleado = empleadoRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Empleado no encontrado con ID: " + id));

        String email = request.email().trim().toLowerCase();
        if (empleadoRepository.existsByNDocumentoAndIdNot(request.nDocumento(), id)) {
            throw new BusinessConflictException("Otro empleado ya tiene registrado ese número de documento");
        }
        if (empleadoRepository.existsByEmailIgnoreCaseAndIdNot(email, id)) {
            throw new BusinessConflictException("Otro empleado ya tiene registrado ese correo electrónico");
        }

        empleado.setNombre(request.nombre().trim());
        empleado.setNDocumento(request.nDocumento());
        empleado.setEmail(email);
        empleado.setTelefono(request.telefono().trim());
        empleado.setDireccion(request.direccion().trim());
        if (request.cargo() != null && !request.cargo().isBlank()) {
            empleado.setCargo(request.cargo().trim());
        }

        return toResponse(empleadoRepository.save(empleado));
    }

    @Transactional
    public void eliminar(Long id) {
        EmpleadoEntity empleado = empleadoRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Empleado no encontrado con ID: " + id));
        empleado.setActivo(false);
        empleadoRepository.save(empleado);
    }

    public static EmpleadoResponse toResponse(EmpleadoEntity e) {
        return new EmpleadoResponse(
                e.getId(),
                e.getNombre(),
                e.getNDocumento(),
                e.getEmail(),
                e.getTelefono(),
                e.getDireccion(),
                e.getCargo(),
                e.isActivo(),
                e.getCreatedAt()
        );
    }
}
