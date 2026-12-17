-- V8: category can be favorited (shown pinned at top).
-- (Question-level favoriting already exists from V7 and now gets a purpose:
--  "Review flagged" exams are built from questions with favorite = true.)

ALTER TABLE categories
    ADD COLUMN favorite BOOLEAN NOT NULL DEFAULT FALSE;
