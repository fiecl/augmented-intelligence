package com.fiecl.exampractice.domain;

/**
 * Supported question formats.
 * New types (e.g., TRUE_FALSE, MULTI_SELECT, FILL_IN_BLANK) added here
 * must also be added to the V__N__xxx.sql CHECK constraint for questions.question_type.
 */
public enum QuestionType {
    IDENTIFICATION,
    MULTIPLE_CHOICE
}
