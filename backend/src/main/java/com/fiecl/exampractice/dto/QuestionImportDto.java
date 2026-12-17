package com.fiecl.exampractice.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fiecl.exampractice.domain.QuestionType;
import com.fiecl.exampractice.domain.ScoringMode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.List;

/**
 * Optional fields on each question: points (default 1), scoringMode
 * (default per-type), hint, imageUrl.
 * Optional on the category: timeLimitMinutes (null = no timer).
 *
 * NON_NULL inclusion keeps exported JSON tidy: only populated fields
 * are emitted, but imports still happily accept the same files.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record QuestionImportDto(
        @NotBlank String category,
        @Min(1) Integer timeLimitMinutes,
        @Valid @NotNull List<ImportedQuestion> questions
) {
    @JsonInclude(JsonInclude.Include.NON_NULL)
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

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ImportedChoice(
            @NotBlank String text,
            boolean correct,
            String imageUrl
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ImportedPair(
            @NotBlank String left,
            @NotBlank String right
    ) {}
}
