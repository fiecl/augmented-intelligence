package com.fiecl.exampractice.dto;

import java.util.List;

public record CsvImportResult(
        int rowsRead,
        int questionsCreated,
        List<String> errors
) {}
