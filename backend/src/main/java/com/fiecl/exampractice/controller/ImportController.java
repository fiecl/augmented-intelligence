package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.dto.QuestionImportDto;
import com.fiecl.exampractice.service.QuestionBundleImportService;
import com.fiecl.exampractice.service.QuestionImportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/import")
@RequiredArgsConstructor
public class ImportController {

    private final QuestionImportService importService;
    private final QuestionBundleImportService bundleImportService;

    @PostMapping("/questions")
    public Map<String, Object> importQuestions(@Valid @RequestBody QuestionImportDto dto) {
        int count = importService.importBatch(dto);
        return Map.of(
                "imported", count,
                "category", dto.category()
        );
    }

    /**
     * Import a .zip bundle containing questions.json + images/.
     * Images under images/ are extracted to the uploads directory and their
     * paths rewritten throughout the JSON before the usual import runs.
     */
    @PostMapping("/questions-bundle")
    public Map<String, Object> importBundle(@RequestParam("file") MultipartFile file) {
        var result = bundleImportService.importBundle(file);
        Map<String, Object> out = new HashMap<>();
        out.put("imported", result.imported());
        out.put("category", result.category());
        out.put("imagesExtracted", result.imagesExtracted());
        out.put("warnings", result.warnings());
        return out;
    }
}
