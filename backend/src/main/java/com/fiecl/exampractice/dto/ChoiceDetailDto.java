package com.fiecl.exampractice.dto;

/**
 * Choice with the correct-flag included — for ADMIN/management screens only.
 * Never return this from an exam endpoint; use ChoiceDto there instead.
 */
public record ChoiceDetailDto(
        Long id,
        String text,
        boolean correct,
        int displayOrder
) {}
