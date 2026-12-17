package com.fiecl.exampractice.dto;

/**
 * One item in an ORDERING question. `correctPosition` is the 0-based index this
 * item should end up at. The UI shuffles the list; the user re-orders; grading
 * compares each item's final index against its `correctPosition`.
 */
public record OrderingItemDto(Long id, String text, int correctPosition) {}
