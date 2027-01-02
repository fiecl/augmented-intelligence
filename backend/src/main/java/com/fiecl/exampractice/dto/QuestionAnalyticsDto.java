package com.fiecl.exampractice.dto;

import java.time.Instant;

public record QuestionAnalyticsDto(
        Long questionId,
        Long categoryId,
        String categoryName,
        String questionText,
        String type,
        String difficulty,
        boolean favorite,
        int timesAnswered,
        int timesFullyCorrect,
        int timesWrong,
        Instant lastAnsweredAt,
        String correctAnswerText
) {
    public double accuracyRate() {
        return timesAnswered == 0 ? 0.0 : (double) timesFullyCorrect / timesAnswered;
    }
}
