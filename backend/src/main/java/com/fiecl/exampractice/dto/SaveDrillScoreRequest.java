package com.fiecl.exampractice.dto;
import jakarta.validation.constraints.Min;
public record SaveDrillScoreRequest(
        @Min(0) int correctCount,
        @Min(0) int totalAnswered,
        @Min(1) int durationSeconds) {}
