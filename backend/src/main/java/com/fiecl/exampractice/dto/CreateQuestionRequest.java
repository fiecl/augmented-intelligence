package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.QuestionType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record CreateQuestionRequest(
        @NotNull Long categoryId,
        @NotNull QuestionType type,
        @NotBlank String text,
        String explanation,
        String answer,
        @Valid List<ChoiceInput> choices
) {
    public record ChoiceInput(
            @NotBlank String text,
            boolean correct
    ) {}
}
