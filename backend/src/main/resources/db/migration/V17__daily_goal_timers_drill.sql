-- V17 — daily goal per user + per-question timer on categories + drill-score table

-- Daily answer goal (used to render the progress ring)
ALTER TABLE users ADD COLUMN daily_goal INT NOT NULL DEFAULT 20;

-- Optional per-question countdown in seconds (0 or NULL = disabled; whole-exam timer still available)
ALTER TABLE categories ADD COLUMN per_question_seconds INT;

-- Store the best-ever drill results so users have a target to beat
CREATE TABLE drill_scores (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    correct_count INT NOT NULL,
    total_answered INT NOT NULL,
    duration_seconds INT NOT NULL,
    played_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_drill_scores_user ON drill_scores(user_id, correct_count DESC, played_at DESC);
