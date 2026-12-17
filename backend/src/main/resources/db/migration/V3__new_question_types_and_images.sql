-- ========================================================================
--  V3 — New question types + image support
-- ========================================================================

-- Allow new question types in the CHECK constraint
ALTER TABLE questions DROP CONSTRAINT chk_question_type;
ALTER TABLE questions ADD CONSTRAINT chk_question_type
    CHECK (question_type IN (
        'IDENTIFICATION',
        'MULTIPLE_CHOICE',
        'TRUE_FALSE',
        'ENUMERATION',
        'MULTI_SELECT'
    ));

-- Image URL attached to the question itself (optional)
ALTER TABLE questions ADD COLUMN image_url TEXT;

-- Image URL for a choice (optional; MULTIPLE_CHOICE and MULTI_SELECT can use it)
ALTER TABLE question_choices ADD COLUMN image_url TEXT;

-- For ENUMERATION we want stable ordering when showing expected items in history detail
ALTER TABLE question_accepted_answers ADD COLUMN display_order INTEGER NOT NULL DEFAULT 0;
