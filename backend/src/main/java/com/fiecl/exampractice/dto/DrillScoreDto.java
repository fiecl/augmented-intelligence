package com.fiecl.exampractice.dto;
import java.time.Instant;
public record DrillScoreDto(
        Long id, int correctCount, int totalAnswered, int durationSeconds, Instant playedAt) {}
