package com.fiecl.exampractice.dto;

/**
 * Choice as seen by the client during an exam — the is_correct flag
 * is intentionally not exposed until the user submits an answer.
 */
public record ChoiceDto(Long id, String text) {}
