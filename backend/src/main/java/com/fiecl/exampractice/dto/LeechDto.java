package com.fiecl.exampractice.dto;

public record LeechDto(
        Long questionId, Long categoryId, String categoryName,
        String questionText, String type, String difficulty,
        int timesAnswered, int timesWrong,
        double accuracy, int consecutiveWrong,
        String correctAnswerPreview) {}
