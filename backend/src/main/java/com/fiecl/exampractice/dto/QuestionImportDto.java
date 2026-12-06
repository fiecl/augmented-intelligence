package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.QuestionType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/**
 * Shape of the JSON uploaded via POST /api/import/questions.
 *
 * Example:
 * {
 *   "category": "Spring Boot Basics",
 *   "questions": [
 *     {
 *       "type": "MULTIPLE_CHOICE",
 *       "text": "...",
 *       "explanation": "...",
 *       "choices": [
 *         {"text": "A", "correct": false},
 *         {"text": "B", "correct": true}
 *       ]
 *     },
 *     {
 *       "type": "IDENTIFICATION",
 *       "text": "...",
 *       "explanation": "...",
 *       "answer": "..."
 *     }
 *   ]
 * }
 */
public record QuestionImportDto(
        @NotBlank String category,
        @Valid @NotNull List<ImportedQuestion> questions
) {
    public record ImportedQuestion(
            @NotNull QuestionType type,
            @NotBlank String text,
            String explanation,
            String answer,
            List<ImportedChoice> choices
    ) {}

    public record ImportedChoice(
            @NotBlank String text,
            boolean correct
    ) {}
}
