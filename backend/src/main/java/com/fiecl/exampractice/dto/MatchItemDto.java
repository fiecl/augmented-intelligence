package com.fiecl.exampractice.dto;

/**
 * One side of a match (left or right) as shown to the client during an exam.
 * The `id` is the MatchPair row id — the grader uses it to tell whether the user's
 * pairing is correct (if user put right-id-X next to left-id-X, that's correct).
 */
public record MatchItemDto(Long id, String text) {}
