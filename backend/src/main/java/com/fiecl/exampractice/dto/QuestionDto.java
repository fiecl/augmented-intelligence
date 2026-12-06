package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.QuestionType;

import java.util.List;

/**
 * Question as presented to the client during an exam.
 * For MULTIPLE_CHOICE: choices is populated; answer never included.
 * For IDENTIFICATION: choices is empty.
 */
public record QuestionDto(
        Long id,
        QuestionType type,
        String text,
        List<ChoiceDto> choices
) {}
