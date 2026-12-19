package com.fiecl.exampractice.dto;

public record CategoryMistakeSummaryDto(
        Long categoryId,
        int totalAnswered,
        int totalWrong
) {
    public double wrongRate() {
        return totalAnswered == 0 ? 0.0 : (double) totalWrong / totalAnswered;
    }
}
