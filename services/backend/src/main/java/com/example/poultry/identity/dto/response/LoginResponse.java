package com.example.poultry.identity.dto.response;

public record LoginResponse(String accessToken, String refreshToken, long expiresIn, AuthUserSummaryResponse user) {

}
