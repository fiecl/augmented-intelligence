-- V10: personal notes per question, cross-category tags, and study-time accrual.

-- 1. Personal notes on a question (admin/owner note, separate from the public explanation)
ALTER TABLE questions
    ADD COLUMN notes TEXT;

-- 2. Cross-category tags
CREATE TABLE tags (
    id   BIGSERIAL PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    color VARCHAR(20)        -- optional hex / name
);

CREATE TABLE question_tags (
    question_id BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    tag_id      BIGINT NOT NULL REFERENCES tags(id)      ON DELETE CASCADE,
    PRIMARY KEY (question_id, tag_id)
);

CREATE INDEX idx_question_tags_tag_id ON question_tags(tag_id);

-- 3. Study-time accrual: add minutes_studied to the activity_days table
ALTER TABLE user_activity_days
    ADD COLUMN minutes_studied INTEGER NOT NULL DEFAULT 0;
