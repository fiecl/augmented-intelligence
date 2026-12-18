-- V11: remove the tags feature entirely.
-- Drops the join table first (it has FKs to both parents), then the tags table.

DROP TABLE IF EXISTS question_tags;
DROP TABLE IF EXISTS tags;
