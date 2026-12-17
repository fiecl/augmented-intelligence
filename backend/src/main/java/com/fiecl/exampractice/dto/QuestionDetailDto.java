package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.QuestionType;
import com.fiecl.exampractice.domain.ScoringMode;

import java.math.BigDecimal;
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
        String correctAnswerText,
        List<String> acceptedAnswers,
        List<ChoiceDetailDto> choices,
        List<MatchPairDetailDto> matchPairs
) {}
