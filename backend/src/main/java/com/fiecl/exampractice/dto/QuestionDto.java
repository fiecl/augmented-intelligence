package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.QuestionType;

import java.math.BigDecimal;
import java.util.List;

/**
 * Question as presented to the client during an exam.
 */
public record QuestionDto(
        Long id,
        QuestionType type,
        String text,
        String imageUrl,
        String hint,
        BigDecimal points,
        List<ChoiceDto> choices,
        Integer expectedCount,
        List<MatchItemDto> leftItems,
        List<MatchItemDto> rightItems,
        /** For CLOZE: number of blanks (one input per blank on the UI). */
        Integer clozeBlankCount,
        /** For ORDERING: items SHUFFLED for the user to re-order. */
        List<OrderingItemDto> orderingItems,
        String difficulty,
        List<String> images
) {}
