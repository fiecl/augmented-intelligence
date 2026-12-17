-- V7: favorites + two new question types (CLOZE, ORDERING).
--
-- CLOZE   : question text contains one or more '___' placeholders. Each blank
--           has one or more accepted spellings stored in question_accepted_answers,
--           grouped via the new `blank_index` column (0 = first blank, 1 = second, …).
-- ORDERING: items stored in question_accepted_answers; the stored `display_order`
--           IS the correct position. UI shuffles them for presentation.

-- Favorite flag per question (shared across users here — app is single-user per deployment).
ALTER TABLE questions
    ADD COLUMN favorite BOOLEAN NOT NULL DEFAULT FALSE;

-- Blank index for CLOZE accepted answers; 0 default keeps every existing row valid.
ALTER TABLE question_accepted_answers
    ADD COLUMN blank_index INTEGER NOT NULL DEFAULT 0;

-- Widen the question_type CHECK to allow CLOZE and ORDERING.
ALTER TABLE questions
    DROP CONSTRAINT IF EXISTS questions_question_type_check;

ALTER TABLE questions
    ADD CONSTRAINT questions_question_type_check
    CHECK (question_type IN (
        'IDENTIFICATION',
        'MULTIPLE_CHOICE',
        'TRUE_FALSE',
        'ENUMERATION',
        'MULTI_SELECT',
        'MATCHING',
        'CLOZE',
        'ORDERING'
    ));
