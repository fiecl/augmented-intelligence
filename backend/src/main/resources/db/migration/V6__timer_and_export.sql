-- V6: add optional per-category time limit and per-session expiry tracking.

ALTER TABLE categories
    ADD COLUMN time_limit_minutes INTEGER;

ALTER TABLE categories
    ADD CONSTRAINT chk_categories_time_limit_positive
    CHECK (time_limit_minutes IS NULL OR time_limit_minutes > 0);

ALTER TABLE exam_sessions
    ADD COLUMN expires_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE exam_sessions
    ADD COLUMN time_expired BOOLEAN NOT NULL DEFAULT FALSE;
