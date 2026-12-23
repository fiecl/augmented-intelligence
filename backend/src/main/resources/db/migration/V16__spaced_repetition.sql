-- V16 — Spaced Repetition (SM-2 algorithm). Opt-in per category.

-- Per-category toggle
ALTER TABLE categories ADD COLUMN srs_enabled BOOLEAN NOT NULL DEFAULT FALSE;

-- Per-user, per-question SRS state
CREATE TABLE question_srs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question_id BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    -- SM-2 state
    repetitions INT NOT NULL DEFAULT 0,          -- consecutive successful recalls
    interval_days INT NOT NULL DEFAULT 1,        -- days until next review
    ease_factor NUMERIC(4, 2) NOT NULL DEFAULT 2.50,  -- SM-2 "easiness"; starts at 2.5
    next_review_at TIMESTAMP NOT NULL,
    last_reviewed_at TIMESTAMP,
    UNIQUE (user_id, question_id)
);
CREATE INDEX idx_srs_next_review ON question_srs(user_id, next_review_at);
CREATE INDEX idx_srs_question ON question_srs(question_id);
