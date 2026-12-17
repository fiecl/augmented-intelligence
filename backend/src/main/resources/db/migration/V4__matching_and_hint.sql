-- ========================================================================
--  V4 — Matching question type + IDENTIFICATION hint
-- ========================================================================

-- Allow MATCHING as a question type
ALTER TABLE questions DROP CONSTRAINT chk_question_type;
ALTER TABLE questions ADD CONSTRAINT chk_question_type
    CHECK (question_type IN (
        'IDENTIFICATION',
        'MULTIPLE_CHOICE',
        'TRUE_FALSE',
        'ENUMERATION',
        'MULTI_SELECT',
        'MATCHING'
    ));

-- Optional hint shown under the question text (useful for IDENTIFICATION)
ALTER TABLE questions ADD COLUMN hint TEXT;

-- Pairs for MATCHING questions
-- Each row represents one correct left<->right pair.
CREATE TABLE question_match_pairs (
    id             BIGSERIAL PRIMARY KEY,
    question_id    BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    left_text      TEXT NOT NULL,
    right_text     TEXT NOT NULL,
    display_order  INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_match_question ON question_match_pairs(question_id);
