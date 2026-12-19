package com.fiecl.exampractice.dto;

import java.time.Instant;

public record GeographyScoreDto(
        Long id,
        String mode,
        String region,
        String viewMode,
        int correctCount,
        int totalCount,
        int durationSeconds,
        Instant playedAt
) {
    public double accuracy() {
        return totalCount == 0 ? 0.0 : (double) correctCount / totalCount;
    }
}
