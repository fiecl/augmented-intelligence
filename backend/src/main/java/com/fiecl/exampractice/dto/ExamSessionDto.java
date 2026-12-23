package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.ExamMode;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record ExamSessionDto(
        Long sessionId,
        ExamMode mode,
        Long categoryId,
        String categoryName,
        Instant startedAt,
        Instant completedAt,
        Instant expiresAt,
        Integer timeLimitMinutes,
        Integer perQuestionSeconds,
        boolean timeExpired,
        int totalQuestions,
        int correctCount,
        BigDecimal pointsEarned,
        BigDecimal pointsPossible,
        List<QuestionDto> questions
) {}
