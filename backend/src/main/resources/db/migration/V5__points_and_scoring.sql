-- ========================================================================
--  V5 — Point values + scoring modes per question
-- ========================================================================

-- Per-question point value (default 1.0, configurable)
ALTER TABLE questions ADD COLUMN points DECIMAL(10,2) NOT NULL DEFAULT 1.0;

-- Per-question scoring mode:
--   BINARY             - all or nothing
--   PARTIAL            - (correct / total) × points, no penalty for wrong
--   RIGHT_MINUS_WRONG  - ((correct - wrong) / total) × points, floor at 0
ALTER TABLE questions ADD COLUMN scoring_mode VARCHAR(30) NOT NULL DEFAULT 'BINARY';
ALTER TABLE questions ADD CONSTRAINT chk_scoring_mode
    CHECK (scoring_mode IN ('BINARY', 'PARTIAL', 'RIGHT_MINUS_WRONG'));

-- Give existing ENUMERATION and MATCHING questions PARTIAL by default
-- (more pedagogically useful than BINARY for multi-item types)
UPDATE questions SET scoring_mode = 'PARTIAL'
WHERE question_type IN ('ENUMERATION', 'MATCHING');

-- Session totals in points (keeping correct_count for backward-compat display)
ALTER TABLE exam_sessions ADD COLUMN points_earned   DECIMAL(10,2) NOT NULL DEFAULT 0.0;
ALTER TABLE exam_sessions ADD COLUMN points_possible DECIMAL(10,2) NOT NULL DEFAULT 0.0;

-- Backfill historical sessions: points_earned = correct_count, points_possible = total_questions
UPDATE exam_sessions SET
    points_earned   = correct_count::decimal,
    points_possible = total_questions::decimal;

-- Per-answer points
ALTER TABLE exam_answers ADD COLUMN points_earned   DECIMAL(10,2) NOT NULL DEFAULT 0.0;
ALTER TABLE exam_answers ADD COLUMN points_possible DECIMAL(10,2) NOT NULL DEFAULT 1.0;

-- Backfill historical answers: was correct = 1, else 0
UPDATE exam_answers SET points_earned = CASE WHEN is_correct THEN 1.0 ELSE 0.0 END;
