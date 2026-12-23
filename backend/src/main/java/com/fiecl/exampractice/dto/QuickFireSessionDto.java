package com.fiecl.exampractice.dto;
import java.time.Instant;
public record QuickFireSessionDto(
        Long sessionId, Instant startedAt, Instant completedAt,
        int totalQuestions, int correctCount,
        double accuracy) {}
