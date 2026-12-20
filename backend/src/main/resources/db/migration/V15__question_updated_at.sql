-- V15 — Track when a question was last edited (used for the "Most recently updated" sort)
ALTER TABLE questions ADD COLUMN updated_at TIMESTAMP;
-- Backfill with created_at so existing questions have a sensible default
UPDATE questions SET updated_at = created_at WHERE updated_at IS NULL;
ALTER TABLE questions ALTER COLUMN updated_at SET NOT NULL;
ALTER TABLE questions ALTER COLUMN updated_at SET DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX idx_questions_updated_at ON questions(category_id, updated_at DESC);
