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
    public List<CategoryDto> listAll(@AuthenticationPrincipal String username) {
        return categoryService.listAll(username);
    }

    @GetMapping("/favorites/count")
    public java.util.Map<String, Long> favoriteQuestionCount(@AuthenticationPrincipal String username) {
        return java.util.Map.of("count", categoryService.countFavoriteQuestions(username));
    }

    @GetMapping("/mistake-summary")
    public List<com.fiecl.exampractice.dto.CategoryMistakeSummaryDto> mistakeSummary(
            @AuthenticationPrincipal String username) {
        return categoryService.mistakeSummary(username);
    }

    @PostMapping
    public CategoryDto create(@Valid @RequestBody CreateCategoryRequest req,
                              @AuthenticationPrincipal String username) {
        return categoryService.create(req, username);
    }

    @GetMapping("/{id}")
    public CategoryDto get(@PathVariable Long id, @AuthenticationPrincipal String username) {
        return categoryService.get(id, username);
    }

    @GetMapping("/{id}/questions")
    public List<QuestionDetailDto> listQuestions(@PathVariable Long id,
                                                 @AuthenticationPrincipal String username) {
        return questionService.listByCategory(id, username);
    }

    @PutMapping("/{id}")
    public CategoryDto update(@PathVariable Long id,
                              @Valid @RequestBody UpdateCategoryRequest req,
                              @AuthenticationPrincipal String username) {
        return categoryService.update(id, req, username);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @AuthenticationPrincipal String username) {
        categoryService.delete(id, username);
    }

    @PatchMapping("/{id}/favorite")
    public CategoryDto setFavorite(@PathVariable Long id, @RequestBody FavoriteBody body,
                                   @AuthenticationPrincipal String username) {
        return categoryService.setFavorite(id, body.favorite(), username);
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
    public CategoryDto duplicate(@PathVariable Long id, @AuthenticationPrincipal String username) {
        return categoryService.duplicate(id, username);
    }

    public record FavoriteBody(boolean favorite) {}

    /**
     * Download every question in this category as a JSON file that can be
     * re-imported with POST /api/import/questions.
     */
    @GetMapping("/{id}/export")
    public ResponseEntity<QuestionImportDto> export(@PathVariable Long id,
                                                    @AuthenticationPrincipal String username) {
        QuestionImportDto payload = categoryService.export(id, username);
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
