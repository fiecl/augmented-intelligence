package com.fiecl.exampractice.dto;

public record QuestionMistakeStatsDto(
        Long questionId,
        int timesAnswered,
        int timesWrong,          // includes partial-credit (points earned < possible)
        int timesFullyCorrect
) {
    public double wrongRate() {
        return timesAnswered == 0 ? 0.0 : (double) timesWrong / timesAnswered;
    }
}
