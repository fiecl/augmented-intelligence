package com.fiecl.exampractice.dto;

import jakarta.validation.constraints.NotNull;

/**
 * For MULTIPLE_CHOICE: set choiceId.
 * For IDENTIFICATION:  set textAnswer.
 * sessionId is null for PRACTICE (no persistence).
 */
public record SubmitAnswerRequest(
        Long sessionId,
        @NotNull Long questionId,
        Long choiceId,
        String textAnswer
) {}
