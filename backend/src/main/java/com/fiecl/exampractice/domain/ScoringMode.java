package com.fiecl.exampractice.domain;

/**
 * How partial credit is awarded.
 *
 *   BINARY             : full points iff the whole answer is correct; else 0
 *   PARTIAL            : (correct / total) × points; no penalty for wrong extras
 *   RIGHT_MINUS_WRONG  : ((correct - wrong) / total) × points; floor at 0
 *
 * For single-answer types (IDENTIFICATION, MULTIPLE_CHOICE, TRUE_FALSE) all three
 * modes behave the same, so BINARY is the sensible default and the UI hides the picker.
 */
public enum ScoringMode {
    BINARY,
    PARTIAL,
    RIGHT_MINUS_WRONG
}
