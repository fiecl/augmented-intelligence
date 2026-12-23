package com.fiecl.exampractice.dto;
public record CategoryMasteryDto(
        Long categoryId, String categoryName,
        long totalAnswers, long correctAnswers,
        double accuracy, String level) {}  // STRUGGLING | LEARNING | PROFICIENT | MASTERED | NEW
