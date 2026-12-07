package com.project.sales_manager_ml.config;

import com.project.sales_manager_ml.features.auth.controller.AuthController;
import com.project.sales_manager_ml.features.auth.controller.UsuarioController;
import com.project.sales_manager_ml.features.auth.filter.JwtAuthenticationFilter;
import com.project.sales_manager_ml.features.auth.service.AuthService;
import com.project.sales_manager_ml.features.auth.service.JwtService;
import com.project.sales_manager_ml.features.auth.service.UsuarioAdminService;
import com.project.sales_manager_ml.features.clientes.controller.ClienteController;
import com.project.sales_manager_ml.features.clientes.service.ClienteService;
import com.project.sales_manager_ml.features.ventas.controller.VentaController;
import com.project.sales_manager_ml.features.ventas.dto.VentaResponse;
import com.project.sales_manager_ml.features.ventas.model.EstadoVenta;
import com.project.sales_manager_ml.features.ventas.model.MetodoPago;
import com.project.sales_manager_ml.features.ventas.service.FacturacionService;
import com.project.sales_manager_ml.features.ventas.service.VentaService;
import com.project.sales_manager_ml.predictionModules.PrediccionController;
import com.project.sales_manager_ml.predictionModules.PrediccionService;
import com.project.sales_manager_ml.shared.exception.GlobalExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = {
        AuthController.class,
        UsuarioController.class,
        ClienteController.class,
        VentaController.class,
        PrediccionController.class
})
@Import({
        SecurityConfig.class,
        CorsConfig.class,
        JwtAuthenticationFilter.class,
        GlobalExceptionHandler.class,
        SecurityIntegrationTest.TestJwtConfig.class
})
@TestPropertySource(properties = {
        "app.cors.allowed-origins=http://localhost:4200"
})
class SecurityIntegrationTest {

    private static final String TEST_SECRET = Base64.getEncoder()
            .encodeToString("0123456789abcdef0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.UTF_8));

    @TestConfiguration
    static class TestJwtConfig {
        @Bean
        JwtService jwtService() {
            return new JwtService(TEST_SECRET, 900_000L, 604_800_000L);
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private UserDetailsService userDetailsService;
    @MockitoBean
    private AuthService authService;
    @MockitoBean
    private UsuarioAdminService usuarioAdminService;
    @MockitoBean
    private ClienteService clienteService;
    @MockitoBean
    private VentaService ventaService;
    @MockitoBean
    private FacturacionService facturacionService;
    @MockitoBean
    private PrediccionService prediccionService;

    private String tokenFor(String username, String... authorities) {
        UserDetails user = User.builder()
                .username(username)
                .password("hash")
                .authorities(authorities)
                .build();
        when(userDetailsService.loadUserByUsername(username)).thenReturn(user);
        return jwtService.generateAccessToken(user);
    }

    @Test
    void protectedEndpointWithoutTokenReturns401ProblemDetail() throws Exception {
        mockMvc.perform(get("/api/v1/clientes"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(header().string(HttpHeaders.WWW_AUTHENTICATE, containsString("Bearer")));
    }

    @Test
    void invalidBearerTokenIsRejectedEvenOnPublicEndpoint() throws Exception {
        mockMvc.perform(post("/api/v1/auth/login")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer token.invalido.firma")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"AdminTazy2026!\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }

    @Test
    void refreshTokenCannotAuthenticateProtectedRoute() throws Exception {
        UserDetails user = User.builder().username("vendedor").password("x").authorities("ROLE_VENDEDOR").build();
        String refreshToken = jwtService.generateRefreshToken(user);

        mockMvc.perform(get("/api/v1/clientes")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + refreshToken))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }

    @Test
    void vendedorCannotAccessAdminEndpointsReturns403() throws Exception {
        String token = tokenFor("vendedor1", "ROLE_VENDEDOR");

        mockMvc.perform(get("/api/v1/usuarios")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        mockMvc.perform(post("/api/prediccion/entrenar")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }

    @Test
    void almacenCannotCreateSaleReturns403() throws Exception {
        String token = tokenFor("almacen1", "ROLE_ALMACEN");

        mockMvc.perform(post("/api/v1/ventas")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"id_cliente\":1,\"id_empleado\":1,\"detalles\":[{\"id_producto\":1,\"cantidad\":1}]}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminAndVendedorAllowedRoutesReturnExpectedStatus() throws Exception {
        String adminToken = tokenFor("admin", "ROLE_ADMIN");
        when(usuarioAdminService.listarUsuarios()).thenReturn(List.of());

        mockMvc.perform(get("/api/v1/usuarios")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/prediccion/entrenar")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(content().string("ENTRENADO"));

        String vendedorToken = tokenFor("vendedor1", "ROLE_VENDEDOR");
        when(ventaService.crear(any())).thenReturn(new VentaResponse(
                1L, "FEV-2026-000001", LocalDateTime.now(),
                new BigDecimal("100.00"), new BigDecimal("19.00"), new BigDecimal("119.00"),
                MetodoPago.EFECTIVO, EstadoVenta.COMPLETADA,
                1L, "Ana", 100L, 1L, "Luis", List.of()
        ));

        mockMvc.perform(post("/api/v1/ventas")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + vendedorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"id_cliente\":1,\"id_empleado\":1,\"metodo_pago\":\"EFECTIVO\",\"detalles\":[{\"id_producto\":1,\"cantidad\":1}]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.numeroFactura").value("FEV-2026-000001"));
    }

    @Test
    void validationErrorsReturn400ProblemDetailWithFieldErrors() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"a\",\"email\":\"invalido\",\"password\":\"123\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.errors.username").exists())
                .andExpect(jsonPath("$.errors.email").exists())
                .andExpect(jsonPath("$.errors.password").exists());
    }
}
