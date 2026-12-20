package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.dto.CategoryDto;
import com.fiecl.exampractice.dto.CreateCategoryRequest;
import com.fiecl.exampractice.dto.QuestionDetailDto;
import com.fiecl.exampractice.dto.QuestionImportDto;
import com.fiecl.exampractice.dto.UpdateCategoryRequest;
import com.fiecl.exampractice.service.CategoryService;
import com.fiecl.exampractice.service.QuestionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/categories")
@RequiredArgsConstructor
public class CategoryController {

    private final CategoryService categoryService;
    private final QuestionService questionService;

    @GetMapping
    public List<CategoryDto> listAll() {
        return categoryService.listAll();
    }

    @GetMapping("/favorites/count")
    public java.util.Map<String, Long> favoriteQuestionCount() {
        return java.util.Map.of("count", categoryService.countFavoriteQuestions());
    }

    @GetMapping("/mistake-summary")
    public List<com.fiecl.exampractice.dto.CategoryMistakeSummaryDto> mistakeSummary(
            @AuthenticationPrincipal String username) {
        return categoryService.mistakeSummary(username);
    }

    @PostMapping
    public CategoryDto create(@Valid @RequestBody CreateCategoryRequest req) {
        return categoryService.create(req);
    }

    @GetMapping("/{id}")
    public CategoryDto get(@PathVariable Long id) {
        return categoryService.get(id);
    }

    @GetMapping("/{id}/questions")
    public List<QuestionDetailDto> listQuestions(@PathVariable Long id) {
        return questionService.listByCategory(id);
    }

    @PutMapping("/{id}")
    public CategoryDto update(@PathVariable Long id,
                              @Valid @RequestBody UpdateCategoryRequest req) {
        return categoryService.update(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        categoryService.delete(id);
    }

    @PatchMapping("/{id}/favorite")
    public CategoryDto setFavorite(@PathVariable Long id, @RequestBody FavoriteBody body) {
        return categoryService.setFavorite(id, body.favorite());
    }

    @GetMapping("/{id}/question-analytics")
    public List<com.fiecl.exampractice.dto.QuestionAnalyticsDto> questionAnalytics(
            @AuthenticationPrincipal String username,
            @PathVariable Long id) {
        return questionService.getQuestionAnalytics(username, id);
    }

    @GetMapping("/{id}/most-wronged")
    public java.util.List<Long> mostWrongedInCategory(
            @org.springframework.security.core.annotation.AuthenticationPrincipal String username,
            @PathVariable Long id,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue = "20") int limit) {
        return questionService.getMostWrongedInCategory(username, id, limit);
    }

    @GetMapping("/{id}/mistake-stats")
    public List<com.fiecl.exampractice.dto.QuestionMistakeStatsDto> mistakeStats(
            @AuthenticationPrincipal String username,
            @PathVariable Long id) {
        return questionService.getMistakeStats(username, id);
    }

    @PostMapping("/{id}/duplicate")
    @ResponseStatus(HttpStatus.CREATED)
    public CategoryDto duplicate(@PathVariable Long id) {
        return categoryService.duplicate(id);
    }

    public record FavoriteBody(boolean favorite) {}

    /**
     * Download every question in this category as a JSON file that can be
     * re-imported with POST /api/import/questions.
     */
    @GetMapping("/{id}/export")
    public ResponseEntity<QuestionImportDto> export(@PathVariable Long id) {
        QuestionImportDto payload = categoryService.export(id);
        String safeName = payload.category()
                .replaceAll("[^A-Za-z0-9._-]+", "_")
                .replaceAll("^_+|_+$", "");
        if (safeName.isBlank()) safeName = "category";
        String filename = safeName + ".json";
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_JSON)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" + filename + "\"")
                .body(payload);
    }
}
