package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.ExamMode;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/**
 * Four start shapes:
 *   {categoryId, mode, questionLimit?}                           — normal exam in one category.
 *   {categoryId, mode, questionLimit?, favoritesOnly: true}      — only ⭐ questions in that category.
 *   {mode, favoritesOnly: true, categoryId: null}                — ⭐ across all categories.
 *   {categoryId, mode, questionIds: [...]}                       — retake-specific-questions exam
 *                                                                  (e.g. "retake what I got wrong").
 */
public record StartExamRequest(
        Long categoryId,
        @NotNull ExamMode mode,
        @Min(1) Integer questionLimit,
        Boolean favoritesOnly,
        List<Long> questionIds,
        List<Long> categoryIds
) {}
