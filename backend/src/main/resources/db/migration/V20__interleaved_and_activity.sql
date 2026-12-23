-- V20 — Interleaved practice mode + activity index for heatmap/trends

ALTER TABLE exam_sessions DROP CONSTRAINT chk_session_mode;
ALTER TABLE exam_sessions ADD CONSTRAINT chk_session_mode
    CHECK (mode IN ('PRACTICE', 'ACTUAL', 'QUICKFIRE', 'SIMULATION', 'INTERLEAVED', 'LEECH_REVIEW'));

CREATE INDEX IF NOT EXISTS idx_exam_answers_answered_at ON exam_answers(answered_at);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_user_started ON exam_sessions(user_id, started_at DESC);
