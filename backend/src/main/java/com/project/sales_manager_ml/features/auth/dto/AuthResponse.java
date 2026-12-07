package com.project.sales_manager_ml.features.auth.dto;

public record AuthResponse(
        String accessToken,
        String refreshToken,
        long expiresIn,
        UserSummaryResponse user
) {}
