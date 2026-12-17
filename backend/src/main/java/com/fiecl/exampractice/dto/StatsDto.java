package com.fiecl.exampractice.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Aggregated stats for the Stats page: one series over time plus per-category
 * breakdown + overall totals.
 */
public record StatsDto(
        int totalSessions,
        int totalQuestionsAnswered,
        BigDecimal averageScorePercent,
        List<SessionPoint> sessionsOverTime,
        List<CategoryBreakdown> perCategory
) {
    /** One data point: completed session with score %. */
    public record SessionPoint(
            Long sessionId,
            Long categoryId,
            String categoryName,
            Instant completedAt,
            BigDecimal scorePercent,
            BigDecimal pointsEarned,
            BigDecimal pointsPossible
    ) {}

    public record CategoryBreakdown(
            Long categoryId,
            String categoryName,
            int sessions,
            BigDecimal averageScorePercent,
            BigDecimal bestScorePercent,
            Instant lastCompletedAt
    ) {}
}
