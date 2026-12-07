package com.project.sales_manager_ml.features.auth.service;

import com.project.sales_manager_ml.features.auth.dto.*;
import com.project.sales_manager_ml.features.auth.model.RefreshTokenEntity;
import com.project.sales_manager_ml.features.auth.model.RolEntity;
import com.project.sales_manager_ml.features.auth.model.RoleName;
import com.project.sales_manager_ml.features.auth.model.UsuarioEntity;
import com.project.sales_manager_ml.features.auth.repository.RefreshTokenRepository;
import com.project.sales_manager_ml.features.auth.repository.RolRepository;
import com.project.sales_manager_ml.features.auth.repository.UsuarioRepository;
import com.project.sales_manager_ml.shared.exception.BusinessConflictException;
import com.project.sales_manager_ml.shared.exception.InvalidTokenException;
import com.project.sales_manager_ml.shared.exception.ResourceNotFoundException;
import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UsuarioRepository usuarioRepository;
    private final RolRepository rolRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final CustomUserDetailsService userDetailsService;
    private final JwtService jwtService;

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String login = request.username().trim();
        var auth = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(login, request.password())
        );

        UserDetails userDetails = (UserDetails) auth.getPrincipal();
        UsuarioEntity usuario = usuarioRepository.findByUsernameIgnoreCase(userDetails.getUsername())
                .orElseThrow(() -> new ResourceNotFoundException("Usuario no encontrado"));

        return issueTokenPair(usuario, userDetails, UUID.randomUUID().toString());
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String username = request.username().trim();
        String email = request.email().trim().toLowerCase();

        if (usuarioRepository.existsByUsernameIgnoreCase(username)) {
            throw new BusinessConflictException("El username ya está en uso");
        }
        if (usuarioRepository.existsByEmailIgnoreCase(email)) {
            throw new BusinessConflictException("El correo electrónico ya está registrado");
        }

        RoleName targetRole = request.rol() == RoleName.CLIENTE ? RoleName.CLIENTE : RoleName.VENDEDOR;
        RolEntity rolAsignado = rolRepository.findByNombre(targetRole)
                .orElseThrow(() -> new ResourceNotFoundException("Rol " + targetRole + " no inicializado"));

        UsuarioEntity nuevo = UsuarioEntity.builder()
                .username(username)
                .email(email)
                .passwordHash(passwordEncoder.encode(request.password()))
                .activo(true)
                .cuentaBloqueada(false)
                .roles(Set.of(rolAsignado))
                .build();

        UsuarioEntity guardado = usuarioRepository.save(nuevo);
        UserDetails userDetails = userDetailsService.loadUserByUsername(guardado.getUsername());
        return issueTokenPair(guardado, userDetails, UUID.randomUUID().toString());
    }

    @Transactional(noRollbackFor = InvalidTokenException.class)
    public AuthResponse refresh(RefreshRequest request) {
        final String username;
        try {
            username = jwtService.validateRefreshTokenAndGetSubject(request.refreshToken());
        } catch (JwtException | IllegalArgumentException ex) {
            throw new InvalidTokenException("Refresh token inválido o expirado");
        }

        String hash = sha256Hex(request.refreshToken());
        RefreshTokenEntity stored = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new InvalidTokenException("Refresh token no reconocido"));

        if (stored.isRevocado()) {
            refreshTokenRepository.revokeFamily(stored.getFamiliaId());
            throw new InvalidTokenException("Refresh token reutilizado; sesión revocada por seguridad");
        }

        if (!stored.getExpiraEn().isAfter(Instant.now())) {
            stored.setRevocado(true);
            refreshTokenRepository.save(stored);
            throw new InvalidTokenException("Refresh token expirado");
        }

        UsuarioEntity usuario = stored.getUsuario();
        if (!username.equals(usuario.getUsername()) || !usuario.isActivo() || usuario.isCuentaBloqueada()) {
            refreshTokenRepository.revokeFamily(stored.getFamiliaId());
            throw new InvalidTokenException("La cuenta asociada no está habilitada");
        }

        stored.setRevocado(true);
        refreshTokenRepository.save(stored);

        UserDetails userDetails = userDetailsService.loadUserByUsername(usuario.getUsername());
        return issueTokenPair(usuario, userDetails, stored.getFamiliaId());
    }

    @Transactional
    public void logout(RefreshRequest request) {
        String hash = sha256Hex(request.refreshToken());
        refreshTokenRepository.findByTokenHash(hash).ifPresent(token -> {
            refreshTokenRepository.revokeFamily(token.getFamiliaId());
        });
    }

    @Transactional(readOnly = true)
    public UserSummaryResponse getCurrentUser(String username) {
        UsuarioEntity usuario = usuarioRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario no encontrado"));
        return toSummary(usuario);
    }

    private AuthResponse issueTokenPair(UsuarioEntity usuario, UserDetails userDetails, String familiaId) {
        String accessToken = jwtService.generateAccessToken(userDetails);
        String refreshToken = jwtService.generateRefreshToken(userDetails);

        RefreshTokenEntity refreshEntity = RefreshTokenEntity.builder()
                .tokenHash(sha256Hex(refreshToken))
                .familiaId(familiaId)
                .usuario(usuario)
                .expiraEn(jwtService.getRefreshTokenExpiryInstant())
                .revocado(false)
                .build();
        refreshTokenRepository.save(refreshEntity);

        return new AuthResponse(
                accessToken,
                refreshToken,
                jwtService.getAccessTokenExpirationSeconds(),
                toSummary(usuario)
        );
    }

    public static UserSummaryResponse toSummary(UsuarioEntity usuario) {
        var roles = usuario.getRoles().stream()
                .map(rol -> rol.getNombre().name())
                .sorted()
                .toList();
        Long empleadoId = usuario.getEmpleado() != null ? usuario.getEmpleado().getId() : null;
        String empleadoNombre = usuario.getEmpleado() != null ? usuario.getEmpleado().getNombre() : null;
        return new UserSummaryResponse(
                usuario.getId(),
                usuario.getUsername(),
                usuario.getEmail(),
                roles,
                usuario.isActivo(),
                usuario.isCuentaBloqueada(),
                empleadoId,
                empleadoNombre,
                usuario.getCreatedAt()
        );
    }

    static String sha256Hex(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("Algoritmo SHA-256 no disponible", ex);
        }
    }
}
