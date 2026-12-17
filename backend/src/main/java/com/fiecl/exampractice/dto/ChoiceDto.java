package com.fiecl.exampractice.dto;

/**
 * Choice as seen by the client during an exam.
 * is_correct flag is intentionally omitted — the client can't peek at the answer.
 */
public record ChoiceDto(
        Long id,
        String text,
        String imageUrl
) {}
