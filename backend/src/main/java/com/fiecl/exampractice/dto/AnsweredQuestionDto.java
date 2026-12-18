package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.QuestionType;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record AnsweredQuestionDto(
        Long questionId,
        QuestionType type,
        String questionText,
        String imageUrl,
        String hint,
        String notes,
        String userAnswer,
        String correctAnswer,
        List<String> acceptedAnswers,
        List<ChoiceDetailDto> choices,
        List<MatchPairDetailDto> matchPairs,
        boolean correct,
        BigDecimal pointsEarned,
        BigDecimal pointsPossible,
        String explanation,
        Instant answeredAt
) {}
