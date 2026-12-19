package com.fiecl.exampractice.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

public record SaveGeographyScoreRequest(
        @NotBlank String mode,
        @NotBlank String region,
        @NotBlank String viewMode,
        @Min(0) int correctCount,
        @Min(1) int totalCount,
        @Min(0) int durationSeconds
) {}
