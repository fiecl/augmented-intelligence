package com.fiecl.exampractice.dto;

/**
 * Admin-view match pair — shows the correct mapping. Never returned from exam endpoints.
 */
public record MatchPairDetailDto(
        Long id,
        String leftText,
        String rightText,
        int displayOrder
) {}
