-- V18 — Allow QUICKFIRE as an exam session mode
ALTER TABLE exam_sessions DROP CONSTRAINT chk_session_mode;
ALTER TABLE exam_sessions ADD CONSTRAINT chk_session_mode CHECK (mode IN ('PRACTICE', 'ACTUAL', 'QUICKFIRE'));
