-- V21 — Drop the stale chk_question_type CHECK constraint left behind by V7.
--
-- Background:
--   V1/V3/V4 all managed a CHECK constraint on questions.question_type named
--   'chk_question_type'. V7 tried to widen it to allow CLOZE and ORDERING but
--   dropped 'questions_question_type_check' (the WRONG name — that constraint
--   never existed on databases that went through V1→V4). On those databases
--   the old 'chk_question_type' was never removed and still enforces the pre-V7
--   type list, so any CLOZE or ORDERING insert fails with:
--     ERROR: new row for relation "questions" violates check constraint
--     "chk_question_type"
--
-- Fix: drop both the stale and new constraint if present, then install one
-- canonical constraint with every current type. Safe to run on any schema
-- state — brand-new DBs where V7 did the job correctly will just re-install
-- the same constraint under the same name.

ALTER TABLE questions DROP CONSTRAINT IF EXISTS chk_question_type;
ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_question_type_check;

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
