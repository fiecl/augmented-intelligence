package com.fiecl.exampractice.dto;

public record CategoryDto(
        Long id,
        String name,
        String description,
        long questionCount
) {}
