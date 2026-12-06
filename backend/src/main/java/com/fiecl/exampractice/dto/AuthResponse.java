package com.fiecl.exampractice.dto;

public record AuthResponse(
        String token,
        String tokenType,
        Long expiresInMs,
        String username
) {
    public static AuthResponse bearer(String token, long expiresInMs, String username) {
        return new AuthResponse(token, "Bearer", expiresInMs, username);
    }
}
