package com.fiecl.exampractice.dto;

import java.time.Instant;

public record QuestionReportDto(
        Long id,
        Long questionId,
        String questionText,
        Long categoryId,
        String categoryName,
        String reason,
        String details,
        boolean resolved,
        Instant createdAt
) {}
