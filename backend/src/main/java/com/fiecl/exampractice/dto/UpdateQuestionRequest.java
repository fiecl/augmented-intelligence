package com.fiecl.exampractice.dto;

import com.fiecl.exampractice.domain.ScoringMode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;

import java.math.BigDecimal;
import java.util.List;

public record UpdateQuestionRequest(
        @NotBlank String text,
        String explanation,
        String imageUrl,
        String hint,
        BigDecimal points,
        ScoringMode scoringMode,
        Boolean favorite,
        String notes,
        List<String> answer,
        List<String> items,
        @Valid List<CreateQuestionRequest.ChoiceInput> choices,
        @Valid List<CreateQuestionRequest.PairInput> pairs,
        @Valid List<CreateQuestionRequest.ClozeBlankInput> blanks,
        String difficulty,
        List<String> images
) {}
