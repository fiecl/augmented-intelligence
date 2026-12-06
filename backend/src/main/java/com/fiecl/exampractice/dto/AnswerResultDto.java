package com.fiecl.exampractice.dto;

/**
 * Immediate feedback returned after an answer is submitted.
 *
 * correctAnswer and explanation are always included so the user
 * learns from both practice and actual modes.
 */
public record AnswerResultDto(
        Long questionId,
        boolean correct,
        String correctAnswer,
        String explanation
) {}
