package com.fiecl.exampractice.dto;
import java.util.List;
public record BankHealthDto(
        long totalCategories,
        long totalQuestions,
        long neverAnswered,
        long withImages,
        long withoutImages,
        long easy,
        long medium,
        long hard,
        long unsetDifficulty,
        List<CategoryGapDto> categoriesWithoutHard,
        List<CategoryGapDto> categoriesEmpty
) {
    public record CategoryGapDto(Long id, String name, long questionCount) {}
}
