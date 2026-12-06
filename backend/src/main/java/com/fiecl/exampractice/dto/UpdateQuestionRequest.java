package com.fiecl.exampractice.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;

import java.util.List;

/**
 * Update a question's text/explanation and either its answer (IDENTIFICATION)
 * or its choices (MULTIPLE_CHOICE). Type cannot be changed via update — delete
 * and recreate instead if you need a different type.
 */
public record UpdateQuestionRequest(
        @NotBlank String text,
        String explanation,
        String answer,
        @Valid List<CreateQuestionRequest.ChoiceInput> choices
) {}
