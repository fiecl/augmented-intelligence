package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.ExamMode;

import java.time.Instant;
import java.util.List;

public record ExamSessionDto(
        Long sessionId,
        ExamMode mode,
        Long categoryId,
        String categoryName,
        Instant startedAt,
        Instant completedAt,
        int totalQuestions,
        int correctCount,
        List<QuestionDto> questions
) {}
