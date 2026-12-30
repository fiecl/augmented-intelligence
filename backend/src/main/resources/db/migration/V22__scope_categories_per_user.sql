-- V22 — Per-user scoping for categories
--
-- Until now the categories table was global: every user saw every category,
-- which also meant their questions were shared. This migration partitions
-- categories by owner so each user has their own private bank.
--
-- Backfill strategy:
--   1) Attach each existing category to the user who first used it in an
--      exam_session. This captures the actual working relationship if the
--      app was in use by multiple users.
--   2) For orphan categories (never used in a session), fall back to the
--      lowest-id user (typically the first/admin who set up the DB).
--   3) If NO users exist yet, nothing to backfill — a fresh install will
--      create its first user and own what it adds.

-- 1. Add user_id column (nullable during backfill)
ALTER TABLE categories ADD COLUMN user_id BIGINT;

-- 2. Backfill from exam_sessions (most accurate)
UPDATE categories c
   SET user_id = sub.user_id
  FROM (
    SELECT es.category_id, MIN(es.user_id) AS user_id
      FROM exam_sessions es
     WHERE es.category_id IS NOT NULL
     GROUP BY es.category_id
  ) sub
 WHERE c.id = sub.category_id
   AND c.user_id IS NULL;

-- 3. Fallback — assign orphans to the lowest-id user
UPDATE categories
   SET user_id = (SELECT MIN(id) FROM users)
 WHERE user_id IS NULL
   AND EXISTS (SELECT 1 FROM users);

-- 4. If no users exist and there are orphan categories, we leave them until
--    a user is created. (Fresh-install path — no questions yet.)

-- 5. Add the FK, index, and NOT NULL once everything has an owner
DO $$
BEGIN
  IF (SELECT COUNT(*) FROM categories WHERE user_id IS NULL) = 0 THEN
    ALTER TABLE categories
      ALTER COLUMN user_id SET NOT NULL;
    ALTER TABLE categories
      ADD CONSTRAINT fk_categories_user
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_categories_user ON categories(user_id);

-- 6. Replace the global name-unique constraint with a per-user one
--    (two different users may now have "Biology" independently)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'categories_name_key') THEN
    ALTER TABLE categories DROP CONSTRAINT categories_name_key;
  END IF;
END $$;

ALTER TABLE categories
  ADD CONSTRAINT categories_user_name_unique UNIQUE (user_id, name);
