package com.project.sales_manager_ml.features.auth.service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class JwtService {

    private final String secretKey;
    private final long accessTokenExpiration;
    private final long refreshTokenExpiration;

    public JwtService(
            @Value("${app.jwt.secret}") String secretKey,
            @Value("${app.jwt.access-token-expiration:900000}") long accessTokenExpiration,
            @Value("${app.jwt.refresh-token-expiration:604800000}") long refreshTokenExpiration) {
        this.secretKey = secretKey;
        this.accessTokenExpiration = accessTokenExpiration;
        this.refreshTokenExpiration = refreshTokenExpiration;
    }

    public long getAccessTokenExpirationSeconds() {
        return accessTokenExpiration / 1000L;
    }

    public Instant getRefreshTokenExpiryInstant() {
        return Instant.now().plusMillis(refreshTokenExpiration);
    }

    public String generateAccessToken(UserDetails userDetails) {
        List<String> roles = userDetails.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .toList();
        return buildToken(
                Map.of("type", "access", "roles", roles),
                userDetails.getUsername(),
                accessTokenExpiration
        );
    }

    public String generateRefreshToken(UserDetails userDetails) {
        return buildToken(
                Map.of("type", "refresh"),
                userDetails.getUsername(),
                refreshTokenExpiration
        );
    }

    public String validateAccessTokenAndGetSubject(String token) {
        return validateTokenByType(token, "access");
    }

    public String validateRefreshTokenAndGetSubject(String token) {
        return validateTokenByType(token, "refresh");
    }

    public String extractUsername(String token) {
        return extractClaims(token).getSubject();
    }

    private String validateTokenByType(String token, String expectedType) {
        if (token == null || token.isBlank()) {
            throw new JwtException("Token vacío");
        }
        Claims claims = extractClaims(token);
        if (!expectedType.equals(claims.get("type", String.class))
                || claims.getExpiration() == null
                || !claims.getExpiration().after(new Date())
                || claims.getSubject() == null
                || claims.getSubject().isBlank()) {
            throw new JwtException("Claims de token inválidos");
        }
        return claims.getSubject();
    }

    private String buildToken(Map<String, Object> extraClaims, String subject, long expiration) {
        Instant now = Instant.now();
        return Jwts.builder()
                .claims(extraClaims)
                .subject(subject)
                .id(UUID.randomUUID().toString())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusMillis(expiration)))
                .signWith(getSigningKey())
                .compact();
    }

    private Claims extractClaims(String token) {
        return Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    private SecretKey getSigningKey() {
        byte[] keyBytes = Decoders.BASE64.decode(secretKey);
        return Keys.hmacShaKeyFor(keyBytes);
    }
}
