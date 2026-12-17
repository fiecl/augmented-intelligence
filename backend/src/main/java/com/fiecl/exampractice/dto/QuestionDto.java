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
        List<MatchItemDto> rightItems
) {}
