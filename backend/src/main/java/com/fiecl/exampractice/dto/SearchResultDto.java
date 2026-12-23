package com.fiecl.exampractice.dto;
public record SearchResultDto(
        Long questionId, Long categoryId, String categoryName,
        String questionText, String correctAnswerText, boolean hasImage,
        String type, String difficulty, boolean favorite) {}
