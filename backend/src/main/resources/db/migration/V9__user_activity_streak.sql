-- V9: lightweight per-user daily activity tracker, for computing study streaks.
-- One row per user per calendar day they did any exam (practice or actual).

CREATE TABLE user_activity_days (
    user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    activity_date DATE   NOT NULL,
    PRIMARY KEY (user_id, activity_date)
);

CREATE INDEX idx_user_activity_days_user ON user_activity_days(user_id);
