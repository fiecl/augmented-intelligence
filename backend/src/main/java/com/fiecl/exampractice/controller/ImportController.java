package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.dto.QuestionImportDto;
import com.fiecl.exampractice.service.QuestionImportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/import")
@RequiredArgsConstructor
public class ImportController {

    private final QuestionImportService importService;

    @PostMapping("/questions")
    public Map<String, Object> importQuestions(@Valid @RequestBody QuestionImportDto dto) {
        int count = importService.importBatch(dto);
        return Map.of(
                "imported", count,
                "category", dto.category()
        );
    }
}
