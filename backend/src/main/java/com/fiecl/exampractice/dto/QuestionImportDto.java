package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.QuestionType;
import com.fiecl.exampractice.domain.ScoringMode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.List;

/**
 * Optional fields: points (default 1), scoringMode (default per-type), hint, imageUrl.
 */
public record QuestionImportDto(
        @NotBlank String category,
        @Valid @NotNull List<ImportedQuestion> questions
) {
    public record ImportedQuestion(
            @NotNull QuestionType type,
            @NotBlank String text,
            String explanation,
            String imageUrl,
            String hint,
            BigDecimal points,
            ScoringMode scoringMode,
            List<String> answer,
            List<String> items,
            List<ImportedChoice> choices,
            List<ImportedPair> pairs
    ) {}

    public record ImportedChoice(
            @NotBlank String text,
            boolean correct,
            String imageUrl
    ) {}

    public record ImportedPair(
            @NotBlank String left,
            @NotBlank String right
    ) {}
}
