package com.fiecl.exampractice.dto;
public record StudyPlanDto(
        Long categoryId, String categoryName,
        Integer daysToExam, long totalQuestions, long neverAnswered,
        int questionsPerDay, String recommendation) {}
