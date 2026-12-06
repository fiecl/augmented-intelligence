package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.QuestionType;

import java.util.List;

/**
 * Full question view for ADMIN/management — exposes correctAnswerText and
 * per-choice is_correct flags. Never returned from an exam endpoint.
 */
public record QuestionDetailDto(
        Long id,
        Long categoryId,
        String categoryName,
        QuestionType type,
        String text,
        String explanation,
        String correctAnswerText,
        List<ChoiceDetailDto> choices
) {}
