package com.project.sales_manager_ml.features.auth.service;

import com.project.sales_manager_ml.features.auth.dto.*;
import com.project.sales_manager_ml.features.auth.model.RolEntity;
import com.project.sales_manager_ml.features.auth.model.RoleName;
import com.project.sales_manager_ml.features.auth.model.UsuarioEntity;
import com.project.sales_manager_ml.features.auth.repository.RefreshTokenRepository;
import com.project.sales_manager_ml.features.auth.repository.RolRepository;
import com.project.sales_manager_ml.features.auth.repository.UsuarioRepository;
import com.project.sales_manager_ml.features.empleados.model.EmpleadoEntity;
import com.project.sales_manager_ml.features.empleados.repository.EmpleadoRepository;
import com.project.sales_manager_ml.shared.exception.BadRequestException;
import com.project.sales_manager_ml.shared.exception.BusinessConflictException;
import com.project.sales_manager_ml.shared.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UsuarioAdminService {

    private final UsuarioRepository usuarioRepository;
    private final RolRepository rolRepository;
    private final EmpleadoRepository empleadoRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;

    public List<UserSummaryResponse> listarUsuarios() {
        return usuarioRepository.findAll().stream()
                .map(AuthService::toSummary)
                .toList();
    }

    @Transactional
    public UserSummaryResponse crearUsuario(CreateUsuarioRequest request) {
        String username = request.username().trim();
        String email = request.email().trim().toLowerCase();

        if (usuarioRepository.existsByUsernameIgnoreCase(username)) {
            throw new BusinessConflictException("El username ya está registrado");
        }
        if (usuarioRepository.existsByEmailIgnoreCase(email)) {
            throw new BusinessConflictException("El correo ya está registrado");
        }

        EmpleadoEntity empleado = null;
        if (request.empleadoId() != null) {
            if (usuarioRepository.existsByEmpleadoId(request.empleadoId())) {
                throw new BusinessConflictException("El empleado ya tiene una cuenta de usuario asociada");
            }
            empleado = empleadoRepository.findById(request.empleadoId())
                    .orElseThrow(() -> new ResourceNotFoundException("Empleado no encontrado con ID: " + request.empleadoId()));
        }

        Set<RolEntity> roles = resolveRoles(request.roles());

        UsuarioEntity usuario = UsuarioEntity.builder()
                .username(username)
                .email(email)
                .passwordHash(passwordEncoder.encode(request.password()))
                .empleado(empleado)
                .activo(true)
                .cuentaBloqueada(false)
                .roles(roles)
                .build();

        return AuthService.toSummary(usuarioRepository.save(usuario));
    }

    @Transactional
    public UserSummaryResponse actualizarRoles(Long id, UpdateUsuarioRolesRequest request) {
        UsuarioEntity usuario = usuarioRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario no encontrado con ID: " + id));
        usuario.setRoles(resolveRoles(request.roles()));
        return AuthService.toSummary(usuarioRepository.save(usuario));
    }

    @Transactional
    public UserSummaryResponse actualizarEstado(Long id, UpdateUsuarioEstadoRequest request, String currentUsername) {
        UsuarioEntity usuario = usuarioRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario no encontrado con ID: " + id));

        if (usuario.getUsername().equalsIgnoreCase(currentUsername)
                && (!request.activo() || request.cuentaBloqueada())) {
            throw new BusinessConflictException("No puedes desactivar o bloquear tu propia cuenta activa");
        }

        usuario.setActivo(request.activo());
        usuario.setCuentaBloqueada(request.cuentaBloqueada());
        if (!request.activo() || request.cuentaBloqueada()) {
            refreshTokenRepository.revokeAllForUser(usuario.getId());
        }
        return AuthService.toSummary(usuarioRepository.save(usuario));
    }

    private Set<RolEntity> resolveRoles(Set<String> rawRoles) {
        Set<RolEntity> result = new HashSet<>();
        for (String raw : rawRoles) {
            final RoleName roleName;
            try {
                roleName = RoleName.valueOf(raw.trim().toUpperCase().replace("ROLE_", ""));
            } catch (IllegalArgumentException ex) {
                throw new BadRequestException("Rol inválido: " + raw + ". Roles válidos: ADMIN, VENDEDOR, ALMACEN");
            }
            RolEntity rol = rolRepository.findByNombre(roleName)
                    .orElseThrow(() -> new ResourceNotFoundException("Rol no configurado: " + roleName));
            result.add(rol);
        }
        return result;
    }
}
