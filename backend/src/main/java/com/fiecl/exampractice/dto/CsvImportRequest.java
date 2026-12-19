package com.fiecl.exampractice.dto;

import jakarta.validation.constraints.NotBlank;

public record CsvImportRequest(
        Long categoryId,
        @NotBlank String csv
) {}
