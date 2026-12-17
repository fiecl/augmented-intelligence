package com.fiecl.exampractice.dto;

/**
 * Admin-view choice (includes the correct flag + imageUrl).
 * Never return from an exam endpoint — use ChoiceDto there.
 */
public record ChoiceDetailDto(
        Long id,
        String text,
        boolean correct,
        int displayOrder,
        String imageUrl
) {}
