package com.fiecl.exampractice.domain;

/**
 * Supported question formats. New types must be added to the CHECK constraint
 * on questions.question_type via a new Flyway migration.
 */
public enum QuestionType {
    IDENTIFICATION,
    MULTIPLE_CHOICE,
    TRUE_FALSE,
    ENUMERATION,
    MULTI_SELECT,
    MATCHING
}
