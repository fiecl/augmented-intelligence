package com.fiecl.exampractice.dto;
public record QuickFireQuestionStatDto(
        Long questionId, String questionText, String correctAnswerText,
        int totalAttempts, int wrongCount, double wrongRate) {}
