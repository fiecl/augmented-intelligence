-- V14 — Multiple images per question (carousel support)
-- Keeps the existing `questions.image_url` for back-compat.
-- When question_images has any rows, those are used instead.

CREATE TABLE question_images (
    id BIGSERIAL PRIMARY KEY,
    question_id BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    display_order INT NOT NULL,
    caption TEXT
);
CREATE INDEX idx_question_images_question ON question_images(question_id, display_order);
