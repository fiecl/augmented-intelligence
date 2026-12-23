package com.fiecl.exampractice.dto;

import java.time.LocalDate;

public record CategoryDto(
        Long id,
        String name,
        String description,
        Integer timeLimitMinutes,
        boolean favorite,
        long questionCount,
        long favoriteQuestionCount,
        LocalDate examDate,
        Long parentId,
        Integer daysToExam,
        boolean srsEnabled,
        Integer perQuestionSeconds
) {}
