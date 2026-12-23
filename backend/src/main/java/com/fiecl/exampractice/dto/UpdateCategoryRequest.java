package com.fiecl.exampractice.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

import java.time.LocalDate;

public record UpdateCategoryRequest(
        @NotBlank String name,
        String description,
        @Min(1) Integer timeLimitMinutes,
        Boolean favorite,
        LocalDate examDate,
        Long parentId,
        Boolean srsEnabled,
        Integer perQuestionSeconds
) {}
