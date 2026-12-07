package com.project.sales_manager_ml.config;

import com.project.sales_manager_ml.features.auth.model.RolEntity;
import com.project.sales_manager_ml.features.auth.model.RoleName;
import com.project.sales_manager_ml.features.auth.model.UsuarioEntity;
import com.project.sales_manager_ml.features.auth.repository.RolRepository;
import com.project.sales_manager_ml.features.auth.repository.UsuarioRepository;
import com.project.sales_manager_ml.features.empleados.model.EmpleadoEntity;
import com.project.sales_manager_ml.features.empleados.repository.EmpleadoRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.NonNull;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.Set;

@Slf4j
@Component
@RequiredArgsConstructor
public class DataInitializer implements ApplicationRunner {

    private final RolRepository rolRepository;
    private final UsuarioRepository usuarioRepository;
    private final EmpleadoRepository empleadoRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.seed.admin.username:admin}")
    private String adminUsername;

    @Value("${app.seed.admin.email:admin@tazy.local}")
    private String adminEmail;

    @Value("${app.seed.admin.password:AdminTazy2026!}")
    private String adminPassword;

    @Override
    @Transactional
    public void run(@NonNull ApplicationArguments args) {
        Map<RoleName, String> descriptions = Map.of(
                RoleName.ADMIN, "Administrador total del sistema",
                RoleName.VENDEDOR, "Gestión de ventas POS, facturación y clientes",
                RoleName.ALMACEN, "Gestión de inventario, productos y proveedores",
                RoleName.CLIENTE, "Cliente registrado con acceso a la tienda e-commerce"
        );

        for (var entry : descriptions.entrySet()) {
            rolRepository.findByNombre(entry.getKey())
                    .orElseGet(() -> rolRepository.save(RolEntity.builder()
                            .nombre(entry.getKey())
                            .descripcion(entry.getValue())
                            .build()));
        }

        if (usuarioRepository.existsByRolesNombre(RoleName.ADMIN)) {
            return;
        }

        if (usuarioRepository.existsByUsernameIgnoreCase(adminUsername)
                || usuarioRepository.existsByEmailIgnoreCase(adminEmail)) {
            return;
        }

        RolEntity adminRole = rolRepository.findByNombre(RoleName.ADMIN).orElseThrow();
        EmpleadoEntity adminEmpleado = empleadoRepository.findByEmailIgnoreCase(adminEmail)
                .orElseGet(() -> empleadoRepository.save(EmpleadoEntity.builder()
                        .nombre("Administrador General")
                        .nDocumento(1000000001L)
                        .email(adminEmail)
                        .telefono("3000000000")
                        .direccion("Sede Principal")
                        .cargo("Administrador")
                        .activo(true)
                        .build()));

        UsuarioEntity adminUser = UsuarioEntity.builder()
                .username(adminUsername)
                .email(adminEmail)
                .passwordHash(passwordEncoder.encode(adminPassword))
                .empleado(adminEmpleado)
                .activo(true)
                .cuentaBloqueada(false)
                .roles(Set.of(adminRole))
                .build();

        usuarioRepository.save(adminUser);
        log.info("Usuario administrador inicial '{}' creado correctamente.", adminUsername);
    }
}
