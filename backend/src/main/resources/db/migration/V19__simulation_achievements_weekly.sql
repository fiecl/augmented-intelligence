-- V19 — Exam simulation mode, achievements, weekly goal

-- Widen exam_sessions.mode to include SIMULATION
ALTER TABLE exam_sessions DROP CONSTRAINT chk_session_mode;
ALTER TABLE exam_sessions ADD CONSTRAINT chk_session_mode CHECK (mode IN ('PRACTICE', 'ACTUAL', 'QUICKFIRE', 'SIMULATION'));

-- Weekly goal (add alongside the existing daily_goal)
ALTER TABLE users ADD COLUMN weekly_goal INT NOT NULL DEFAULT 100;

-- Achievement badges
CREATE TABLE achievements (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code VARCHAR(48) NOT NULL,
    earned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, code)
);
CREATE INDEX idx_achievements_user ON achievements(user_id);
