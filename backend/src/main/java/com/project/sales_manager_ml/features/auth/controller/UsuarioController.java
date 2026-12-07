package com.project.sales_manager_ml.features.auth.controller;

import com.project.sales_manager_ml.features.auth.dto.*;
import com.project.sales_manager_ml.features.auth.service.UsuarioAdminService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/usuarios")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class UsuarioController {

    private final UsuarioAdminService usuarioAdminService;

    @GetMapping
    public List<UserSummaryResponse> listar() {
        return usuarioAdminService.listarUsuarios();
    }

    @PostMapping
    public ResponseEntity<UserSummaryResponse> crear(@Valid @RequestBody CreateUsuarioRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(usuarioAdminService.crearUsuario(request));
    }

    @PutMapping("/{id}/roles")
    public UserSummaryResponse actualizarRoles(
            @PathVariable Long id,
            @Valid @RequestBody UpdateUsuarioRolesRequest request) {
        return usuarioAdminService.actualizarRoles(id, request);
    }

    @PatchMapping("/{id}/estado")
    public UserSummaryResponse actualizarEstado(
            @PathVariable Long id,
            @Valid @RequestBody UpdateUsuarioEstadoRequest request,
            Authentication authentication) {
        return usuarioAdminService.actualizarEstado(id, request, authentication.getName());
    }
}
