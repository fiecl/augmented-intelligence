package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.dto.CsvImportRequest;
import com.fiecl.exampractice.dto.CsvImportResult;
import com.fiecl.exampractice.service.CsvImportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/import")
@RequiredArgsConstructor
public class CsvImportController {
    private final CsvImportService service;

    @PostMapping("/csv")
    public ResponseEntity<CsvImportResult> importCsv(
            @Valid @RequestBody CsvImportRequest req,
            @org.springframework.security.core.annotation.AuthenticationPrincipal String username) {
        return ResponseEntity.ok(service.importCsv(req, username));
    }
}
