-- ========================================================================
--  Schema V1 — Exam Practice App
-- ========================================================================

-- Users
CREATE TABLE users (
    id              BIGSERIAL PRIMARY KEY,
    username        VARCHAR(50) NOT NULL UNIQUE,
    email           VARCHAR(255) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Categories
CREATE TABLE categories (
    id              BIGSERIAL PRIMARY KEY,
    name            VARCHAR(100) NOT NULL UNIQUE,
    description     TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Questions
--   question_type: IDENTIFICATION | MULTIPLE_CHOICE (extensible)
--   correct_answer_text: used for IDENTIFICATION (stored lowercased-trimmed for comparison)
CREATE TABLE questions (
    id                   BIGSERIAL PRIMARY KEY,
    category_id          BIGINT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    question_type        VARCHAR(30) NOT NULL,
    question_text        TEXT NOT NULL,
    explanation          TEXT,
    correct_answer_text  TEXT,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_question_type CHECK (question_type IN ('IDENTIFICATION', 'MULTIPLE_CHOICE'))
);

CREATE INDEX idx_questions_category ON questions(category_id);

-- Choices for MULTIPLE_CHOICE questions
CREATE TABLE question_choices (
    id              BIGSERIAL PRIMARY KEY,
    question_id     BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    choice_text     TEXT NOT NULL,
    is_correct      BOOLEAN NOT NULL DEFAULT FALSE,
    display_order   INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_choices_question ON question_choices(question_id);

-- Exam sessions (only persisted for ACTUAL exams)
--   mode: PRACTICE | ACTUAL
CREATE TABLE exam_sessions (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id     BIGINT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    mode            VARCHAR(20) NOT NULL,
    started_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at    TIMESTAMPTZ,
    total_questions INTEGER NOT NULL DEFAULT 0,
    correct_count   INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT chk_session_mode CHECK (mode IN ('PRACTICE', 'ACTUAL'))
);

CREATE INDEX idx_sessions_user ON exam_sessions(user_id);

-- Individual answers inside a session
CREATE TABLE exam_answers (
    id              BIGSERIAL PRIMARY KEY,
    session_id      BIGINT NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
    question_id     BIGINT NOT NULL REFERENCES questions(id) ON DELETE RESTRICT,
    user_answer     TEXT,
    is_correct      BOOLEAN NOT NULL,
    answered_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_answers_session ON exam_answers(session_id);
