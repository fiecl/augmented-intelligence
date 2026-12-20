package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.QuestionType;
import com.fiecl.exampractice.domain.ScoringMode;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record QuestionDetailDto(
        Long id,
        Long categoryId,
        String categoryName,
        QuestionType type,
        String text,
        String explanation,
        String imageUrl,
        String hint,
        BigDecimal points,
        ScoringMode scoringMode,
        boolean favorite,
        String notes,
        String correctAnswerText,
        List<String> acceptedAnswers,
        /** For CLOZE: per-blank accepted answers. Empty for other types. */
        List<ClozeBlankDto> clozeBlanks,
        /** For ORDERING: items in their CORRECT display order (shown to admin only). */
        List<String> orderingItems,
        List<ChoiceDetailDto> choices,
        List<MatchPairDetailDto> matchPairs,
        String difficulty,
        List<String> images,
        Instant updatedAt
) {
    public record ClozeBlankDto(int blankIndex, List<String> acceptedAnswers) {}
}
