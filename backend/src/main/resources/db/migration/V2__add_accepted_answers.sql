-- ========================================================================
--  V2 — Support multiple accepted answers for IDENTIFICATION questions
-- ========================================================================

CREATE TABLE question_accepted_answers (
    id          BIGSERIAL PRIMARY KEY,
    question_id BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    answer_text TEXT   NOT NULL
);

CREATE INDEX idx_accepted_question ON question_accepted_answers(question_id);

-- Backfill existing IDENTIFICATION answers into the new table
INSERT INTO question_accepted_answers (question_id, answer_text)
SELECT id, correct_answer_text
FROM   questions
WHERE  question_type       = 'IDENTIFICATION'
  AND  correct_answer_text IS NOT NULL;
