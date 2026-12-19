-- V12 — Sub-categories, exam date, difficulty, question reports
-- (image_url already exists on questions + question_choices from V3)

-- Parent/child category hierarchy
ALTER TABLE categories ADD COLUMN parent_id BIGINT REFERENCES categories(id) ON DELETE SET NULL;
CREATE INDEX idx_categories_parent ON categories(parent_id);

-- Exam date countdown per category (nullable)
ALTER TABLE categories ADD COLUMN exam_date DATE;

-- Per-question difficulty: EASY, MEDIUM, HARD, or NULL (unset)
ALTER TABLE questions ADD COLUMN difficulty VARCHAR(16);
CREATE INDEX idx_questions_difficulty ON questions(difficulty);

-- Question reports: user-submitted flags for problem questions
CREATE TABLE question_reports (
    id BIGSERIAL PRIMARY KEY,
    question_id BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason VARCHAR(64) NOT NULL,
    details TEXT,
    resolved BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP
);
CREATE INDEX idx_question_reports_question ON question_reports(question_id);
CREATE INDEX idx_question_reports_user_unresolved ON question_reports(user_id, resolved);
