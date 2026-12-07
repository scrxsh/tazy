package com.project.sales_manager_ml.features.clientes.service;

import com.project.sales_manager_ml.features.clientes.dto.ClienteRequest;
import com.project.sales_manager_ml.features.clientes.dto.ClienteResponse;
import com.project.sales_manager_ml.features.clientes.model.ClienteEntity;
import com.project.sales_manager_ml.features.clientes.repository.ClienteRepository;
import com.project.sales_manager_ml.shared.exception.BusinessConflictException;
import com.project.sales_manager_ml.shared.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ClienteService {

    private final ClienteRepository clienteRepository;

    public List<ClienteResponse> listar(String q) {
        List<ClienteEntity> clientes = (q != null && !q.isBlank())
                ? clienteRepository.searchActive(q.trim())
                : clienteRepository.findAllByActivoTrueOrderByNombreAsc();
        return clientes.stream().map(ClienteService::toResponse).toList();
    }

    public ClienteResponse obtenerPorId(Long id) {
        ClienteEntity cliente = clienteRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Cliente no encontrado con ID: " + id));
        return toResponse(cliente);
    }

    @Transactional
    public ClienteResponse crear(ClienteRequest request) {
        String email = request.email().trim().toLowerCase();
        if (clienteRepository.existsByNDocumento(request.nDocumento())) {
            throw new BusinessConflictException("Ya existe un cliente con ese número de documento");
        }
        if (clienteRepository.existsByEmailIgnoreCase(email)) {
            throw new BusinessConflictException("Ya existe un cliente con ese correo electrónico");
        }

        ClienteEntity entity = ClienteEntity.builder()
                .nombre(request.nombre().trim())
                .nDocumento(request.nDocumento())
                .email(email)
                .telefono(request.telefono().trim())
                .direccion(request.direccion().trim())
                .activo(true)
                .build();

        return toResponse(clienteRepository.save(entity));
    }

    @Transactional
    public ClienteResponse actualizar(Long id, ClienteRequest request) {
        ClienteEntity cliente = clienteRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Cliente no encontrado con ID: " + id));

        String email = request.email().trim().toLowerCase();
        if (clienteRepository.existsByNDocumentoAndIdNot(request.nDocumento(), id)) {
            throw new BusinessConflictException("Otro cliente ya tiene registrado ese número de documento");
        }
        if (clienteRepository.existsByEmailIgnoreCaseAndIdNot(email, id)) {
            throw new BusinessConflictException("Otro cliente ya tiene registrado ese correo electrónico");
        }

        cliente.setNombre(request.nombre().trim());
        cliente.setNDocumento(request.nDocumento());
        cliente.setEmail(email);
        cliente.setTelefono(request.telefono().trim());
        cliente.setDireccion(request.direccion().trim());

        return toResponse(clienteRepository.save(cliente));
    }

    @Transactional
    public void eliminar(Long id) {
        ClienteEntity cliente = clienteRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Cliente no encontrado con ID: " + id));
        cliente.setActivo(false);
        clienteRepository.save(cliente);
    }

    public static ClienteResponse toResponse(ClienteEntity c) {
        return new ClienteResponse(
                c.getId(),
                c.getNombre(),
                c.getNDocumento(),
                c.getEmail(),
                c.getTelefono(),
                c.getDireccion(),
                c.isActivo(),
                c.getCreatedAt()
        );
    }
}
