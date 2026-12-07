package com.project.sales_manager_ml.features.auth.service;

import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    private static final String TEST_SECRET = Base64.getEncoder()
            .encodeToString("0123456789abcdef0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.UTF_8));

    private UserDetails sampleUser() {
        return User.builder()
                .username("vendedor1")
                .password("hash")
                .authorities("ROLE_VENDEDOR")
                .build();
    }

    @Test
    void generatesAndValidatesAccessToken() {
        JwtService jwtService = new JwtService(TEST_SECRET, 900_000L, 604_800_000L);
        String token = jwtService.generateAccessToken(sampleUser());

        assertEquals("vendedor1", jwtService.validateAccessTokenAndGetSubject(token));
        assertThrows(JwtException.class, () -> jwtService.validateRefreshTokenAndGetSubject(token));
    }

    @Test
    void rejectsRefreshTokenWhenUsedAsAccessToken() {
        JwtService jwtService = new JwtService(TEST_SECRET, 900_000L, 604_800_000L);
        String refresh = jwtService.generateRefreshToken(sampleUser());

        assertEquals("vendedor1", jwtService.validateRefreshTokenAndGetSubject(refresh));
        assertThrows(JwtException.class, () -> jwtService.validateAccessTokenAndGetSubject(refresh));
    }

    @Test
    void rejectsExpiredAndTamperedTokens() {
        JwtService expiredJwtService = new JwtService(TEST_SECRET, -5_000L, -5_000L);
        String expired = expiredJwtService.generateAccessToken(sampleUser());

        JwtService validator = new JwtService(TEST_SECRET, 900_000L, 604_800_000L);
        assertThrows(JwtException.class, () -> validator.validateAccessTokenAndGetSubject(expired));

        String valid = validator.generateAccessToken(sampleUser());
        String tampered = valid.substring(0, valid.length() - 4) + "AAAA";
        assertThrows(JwtException.class, () -> validator.validateAccessTokenAndGetSubject(tampered));
    }
}
