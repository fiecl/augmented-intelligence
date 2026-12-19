package com.fiecl.exampractice.dto;

import jakarta.validation.constraints.NotBlank;

public record SubmitReportRequest(
        @NotBlank String reason,
        String details
) {}
