package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.ExamMode;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record StartExamRequest(
        @NotNull Long categoryId,
        @NotNull ExamMode mode,
        @Min(1) Integer questionLimit
) {}
