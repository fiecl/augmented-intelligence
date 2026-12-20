package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.QuestionType;
import com.fiecl.exampractice.domain.ScoringMode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.List;

public record CreateQuestionRequest(
        @NotNull Long categoryId,
        @NotNull QuestionType type,
        @NotBlank String text,
        String explanation,
        String imageUrl,
        String hint,
        BigDecimal points,
        ScoringMode scoringMode,
        Boolean favorite,
        String notes,
        List<String> answer,
        List<String> items,
        @Valid List<ChoiceInput> choices,
        @Valid List<PairInput> pairs,
        /** For CLOZE: per-blank accepted answers (index 0 = first blank, etc.). */
        @Valid List<ClozeBlankInput> blanks,
        String difficulty,
        List<String> images
) {
    public record ChoiceInput(
            @NotBlank String text,
            boolean correct,
            String imageUrl
    ) {}

    public record PairInput(
            @NotBlank String left,
            @NotBlank String right
    ) {}

    public record ClozeBlankInput(
            @NotNull List<String> accepted
    ) {}
}
