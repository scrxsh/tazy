package com.project.sales_manager_ml.features.auth.service;

import com.project.sales_manager_ml.features.auth.dto.AuthResponse;
import com.project.sales_manager_ml.features.auth.dto.LoginRequest;
import com.project.sales_manager_ml.features.auth.dto.RefreshRequest;
import com.project.sales_manager_ml.features.auth.dto.RegisterRequest;
import com.project.sales_manager_ml.features.auth.model.RefreshTokenEntity;
import com.project.sales_manager_ml.features.auth.model.RolEntity;
import com.project.sales_manager_ml.features.auth.model.RoleName;
import com.project.sales_manager_ml.features.auth.model.UsuarioEntity;
import com.project.sales_manager_ml.features.auth.repository.RefreshTokenRepository;
import com.project.sales_manager_ml.features.auth.repository.RolRepository;
import com.project.sales_manager_ml.features.auth.repository.UsuarioRepository;
import com.project.sales_manager_ml.shared.exception.InvalidTokenException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    private static final String TEST_SECRET = Base64.getEncoder()
            .encodeToString("0123456789abcdef0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.UTF_8));

    @Mock
    private UsuarioRepository usuarioRepository;
    @Mock
    private RolRepository rolRepository;
    @Mock
    private RefreshTokenRepository refreshTokenRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private AuthenticationManager authenticationManager;
    @Mock
    private CustomUserDetailsService userDetailsService;

    private JwtService jwtService;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService(TEST_SECRET, 900_000L, 604_800_000L);
        authService = new AuthService(
                usuarioRepository,
                rolRepository,
                refreshTokenRepository,
                passwordEncoder,
                authenticationManager,
                userDetailsService,
                jwtService
        );
    }

    @Test
    void loginAuthenticatesAndPersistsHashedRefreshToken() {
        UserDetails userDetails = User.builder()
                .username("admin")
                .password("encoded")
                .authorities("ROLE_ADMIN")
                .build();
        UsuarioEntity usuario = UsuarioEntity.builder()
                .id(1L)
                .username("admin")
                .email("admin@tazy.local")
                .passwordHash("encoded")
                .activo(true)
                .roles(Set.of(RolEntity.builder().id(1L).nombre(RoleName.ADMIN).build()))
                .build();

        when(authenticationManager.authenticate(any()))
                .thenReturn(UsernamePasswordAuthenticationToken.authenticated(userDetails, null, userDetails.getAuthorities()));
        when(usuarioRepository.findByUsernameIgnoreCase("admin")).thenReturn(Optional.of(usuario));
        when(refreshTokenRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        AuthResponse response = authService.login(new LoginRequest("admin", "AdminTazy2026!"));

        assertNotNull(response.accessToken());
        assertNotNull(response.refreshToken());
        assertEquals("admin", response.user().username());
        assertEquals(java.util.List.of("ADMIN"), response.user().roles());

        ArgumentCaptor<RefreshTokenEntity> captor = ArgumentCaptor.forClass(RefreshTokenEntity.class);
        verify(refreshTokenRepository).save(captor.capture());
        assertEquals(AuthService.sha256Hex(response.refreshToken()), captor.getValue().getTokenHash());
        assertFalse(captor.getValue().isRevocado());
    }

    @Test
    void registerAssignsOnlyVendedorRoleAndEncodesPassword() {
        RolEntity rolVendedor = RolEntity.builder().id(2L).nombre(RoleName.VENDEDOR).build();
        UserDetails userDetails = User.builder()
                .username("nuevo")
                .password("hashed")
                .authorities("ROLE_VENDEDOR")
                .build();

        when(usuarioRepository.existsByUsernameIgnoreCase("nuevo")).thenReturn(false);
        when(usuarioRepository.existsByEmailIgnoreCase("nuevo@tazy.local")).thenReturn(false);
        when(rolRepository.findByNombre(RoleName.VENDEDOR)).thenReturn(Optional.of(rolVendedor));
        when(passwordEncoder.encode("Clave1234!")).thenReturn("hashed");
        when(usuarioRepository.save(any())).thenAnswer(inv -> {
            UsuarioEntity u = inv.getArgument(0);
            u.setId(10L);
            return u;
        });
        when(userDetailsService.loadUserByUsername("nuevo")).thenReturn(userDetails);
        when(refreshTokenRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        AuthResponse response = authService.register(new RegisterRequest("nuevo", "Nuevo@tazy.local", "Clave1234!"));

        assertEquals(java.util.List.of("VENDEDOR"), response.user().roles());
        verify(passwordEncoder).encode("Clave1234!");
    }

    @Test
    void registerAssignsClienteRoleWhenRequested() {
        RolEntity rolCliente = RolEntity.builder().id(4L).nombre(RoleName.CLIENTE).build();
        UserDetails userDetails = User.builder()
                .username("cliente1")
                .password("hashed")
                .authorities("ROLE_CLIENTE")
                .build();

        when(usuarioRepository.existsByUsernameIgnoreCase("cliente1")).thenReturn(false);
        when(usuarioRepository.existsByEmailIgnoreCase("cliente1@tazy.local")).thenReturn(false);
        when(rolRepository.findByNombre(RoleName.CLIENTE)).thenReturn(Optional.of(rolCliente));
        when(passwordEncoder.encode("Clave1234!")).thenReturn("hashed");
        when(usuarioRepository.save(any())).thenAnswer(inv -> {
            UsuarioEntity u = inv.getArgument(0);
            u.setId(11L);
            return u;
        });
        when(userDetailsService.loadUserByUsername("cliente1")).thenReturn(userDetails);
        when(refreshTokenRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        AuthResponse response = authService.register(new RegisterRequest("cliente1", "cliente1@tazy.local", "Clave1234!", RoleName.CLIENTE));

        assertEquals(java.util.List.of("CLIENTE"), response.user().roles());
    }

    @Test
    void refreshRotatesTokenAndRevokesPrevious() {
        UsuarioEntity usuario = UsuarioEntity.builder()
                .id(5L)
                .username("vendedor1")
                .email("v1@tazy.local")
                .activo(true)
                .cuentaBloqueada(false)
                .roles(Set.of(RolEntity.builder().id(2L).nombre(RoleName.VENDEDOR).build()))
                .build();
        UserDetails userDetails = User.builder()
                .username("vendedor1")
                .password("x")
                .authorities("ROLE_VENDEDOR")
                .build();
        String oldRefresh = jwtService.generateRefreshToken(userDetails);
        RefreshTokenEntity stored = RefreshTokenEntity.builder()
                .id(1L)
                .tokenHash(AuthService.sha256Hex(oldRefresh))
                .familiaId("fam-123")
                .usuario(usuario)
                .expiraEn(Instant.now().plusSeconds(3600))
                .revocado(false)
                .build();

        when(refreshTokenRepository.findByTokenHash(AuthService.sha256Hex(oldRefresh))).thenReturn(Optional.of(stored));
        when(userDetailsService.loadUserByUsername("vendedor1")).thenReturn(userDetails);
        when(refreshTokenRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        AuthResponse rotated = authService.refresh(new RefreshRequest(oldRefresh));

        assertTrue(stored.isRevocado());
        assertNotEquals(oldRefresh, rotated.refreshToken());
        verify(refreshTokenRepository, times(2)).save(any());
    }

    @Test
    void refreshReuseRevokesEntireTokenFamily() {
        UsuarioEntity usuario = UsuarioEntity.builder()
                .id(5L)
                .username("vendedor1")
                .activo(true)
                .roles(Set.of(RolEntity.builder().id(2L).nombre(RoleName.VENDEDOR).build()))
                .build();
        UserDetails userDetails = User.builder()
                .username("vendedor1")
                .password("x")
                .authorities("ROLE_VENDEDOR")
                .build();
        String reusedRefresh = jwtService.generateRefreshToken(userDetails);
        RefreshTokenEntity stored = RefreshTokenEntity.builder()
                .id(2L)
                .tokenHash(AuthService.sha256Hex(reusedRefresh))
                .familiaId("fam-compromised")
                .usuario(usuario)
                .expiraEn(Instant.now().plusSeconds(3600))
                .revocado(true)
                .build();

        when(refreshTokenRepository.findByTokenHash(AuthService.sha256Hex(reusedRefresh))).thenReturn(Optional.of(stored));

        assertThrows(InvalidTokenException.class, () -> authService.refresh(new RefreshRequest(reusedRefresh)));
        verify(refreshTokenRepository).revokeFamily("fam-compromised");
    }
}
