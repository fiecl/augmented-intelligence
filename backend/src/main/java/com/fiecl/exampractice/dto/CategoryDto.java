package com.fiecl.exampractice.dto;

public record CategoryDto(
        Long id,
        String name,
        String description,
        Integer timeLimitMinutes,
        boolean favorite,
        long questionCount,
        long favoriteQuestionCount
) {}
