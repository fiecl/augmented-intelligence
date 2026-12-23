# Exam Practice App — Design Document

Architecture, data model, and extensibility reference. See [README.md](./README.md) for setup and [API.md](./API.md) for endpoint details.

---

## 1. Purpose

A local self-study tool to practice knowledge tests you design yourself. You upload a question bank organized by category, then take exams against it — in two modes, with immediate feedback and history tracking.

---

## 2. Features

### 2.1 Accounts
- Register with username + email + password
- Login returns a JWT (valid for 24h; `JWT_EXPIRATION_MS` in `.env` overrides)
- All non-auth calls require `Authorization: Bearer <token>`
- Passwords are stored as bcrypt hashes

### 2.2 Question categories
- Every question belongs to one category
- Categories are created on-demand during JSON import — no need to pre-create
- `GET /api/categories` lists all with current question counts
- Full CRUD via the Manage page: rename / delete, set a per-category exam timer
- **Export** a category as an import-compatible JSON file (one click in the UI; round-trips on re-import)

### 2.3 Question types

| Type | Shape | Submit field | Grading signal |
|---|---|---|---|
| `IDENTIFICATION` | short text answer | `textAnswer` | normalized match vs any accepted spelling |
| `MULTIPLE_CHOICE` | choose one of N | `choiceId` | the `is_correct` flag of chosen choice |
| `TRUE_FALSE` | true / false | `textAnswer` ("true"/"false") | normalized match vs stored bool string |
| `ENUMERATION` | list N items | `textAnswers` (array) | correct/wrong counts vs expected set |
| `MULTI_SELECT` | check all that apply | `choiceIds` (array) | correct/wrong counts vs correct set |
| `MATCHING` | pair each left with a right | `matchPairs` (array) | per-pair correctness count |

Grading signal (correct count, wrong count, expected total) feeds the per-question **scoring mode** and **points** to produce the actual score (see §2.5).

Adding a new type is a 3-step change — see §9 Extensibility.

### 2.4 Lenient answer matching (ID / TRUE_FALSE / ENUMERATION)
Both user input and stored answers are normalized before comparison:
- Lowercased
- Unicode diacritics stripped (`brasília` → `brasilia`)
- Punctuation stripped (except hyphens)
- Internal whitespace collapsed; leading/trailing trimmed

So `"Amazon RDS"`, `"amazon rds"`, `"  AMAZON   RDS!  "` all match the same stored answer. Implementation: `service/AnswerNormalizer.java`.

### 2.5 Points + scoring modes

Every question has a `points` value (decimal, default 1) and a `scoringMode`:

- **`BINARY`** — full points iff `correctCount == totalExpected && wrongCount == 0`, else 0. Default for single-answer types.
- **`PARTIAL`** — `(correctCount / totalExpected) × points`. Default for ENUMERATION and MATCHING.
- **`RIGHT_MINUS_WRONG`** — `max(0, (correctCount − wrongCount) / totalExpected) × points`. SAT-style.

Decimals allowed (e.g., `points: 2.5`). Final per-answer score is stored on `exam_answers.points_earned`; session totals aggregate on `exam_sessions.points_earned` / `.points_possible`.

### 2.6 Hints
Optional `hint` field on any question, displayed above the input/choices. Useful on IDENTIFICATION (`"_ _ _"`, `"Starts with S"`, etc.).

### 2.7 Image support (any type)
Questions can carry an `imageUrl`. MC/MULTI_SELECT choices can each carry their own `imageUrl`. Any public URL or `data:` URI; served inline by the frontend.

### 2.8 Exam modes
- **`PRACTICE`** — questions served and graded; feedback shown; **nothing persisted**
- **`ACTUAL`** — session row created; each answer logged; score tracked; appears in history

### 2.9 Configurable exam length
`POST /api/exams/start` accepts an optional `questionLimit`. If omitted, **all questions in the category** are served (randomized, no repeats within an attempt). The Categories page offers 5 / 10 / 20 / 50 / All.

### 2.10 Choice shuffling
`MULTIPLE_CHOICE` and `MULTI_SELECT` choices are shuffled per request so position isn't a cue. MATCHING shuffles both the left column and the right pool independently.

### 2.11 Per-category timer
A category can carry an optional `time_limit_minutes`. When set, **actual-mode** sessions start with an `expires_at = started_at + limit`. The frontend shows a live countdown; on expiry the exam auto-submits. The backend also refuses answers submitted more than 3 seconds past the deadline (returns `409`), closing the client-bypass loophole. Practice mode is never timed.

### 2.12 Immediate feedback
Every answer submission returns:
- Whether it was fully correct (`correct: true/false`)
- Points earned vs possible (so you can show "Partial credit — 1.5 / 2.0 pts")
- The canonical correct answer (text)
- Your own uploaded explanation
- For `ENUMERATION`: which items you got right, missed, or added extra
- For `MULTI_SELECT` / `MULTIPLE_CHOICE`: all correct choice IDs
- For `MATCHING`: the expected left→right pairs

### 2.13 Exam history
- `GET /api/exams/history` — all your past actual-mode sessions (summary with points)
- `GET /api/exams/sessions/{id}` — full per-question breakdown with your answers, verdicts, points, and the correct answers
- `DELETE /api/exams/{id}` — remove one session from your history

### 2.14 Question bank upload
`POST /api/import/questions` takes a single JSON with a `category`, an optional `timeLimitMinutes`, and an array of `questions` of any type mix. Repeated uploads append to the same category.

### 2.15 Category export
`GET /api/categories/{id}/export` returns a JSON file in the exact same shape as the import. Export → modify → import works for sharing banks or backing up.

### 2.16 Inline question editor
In the Manage UI, clicking **Edit** on a question opens the editor directly beneath that question row — no scrolling back to the top. The editor for **Add** still appears at the top of the page.

---

## 3. Architecture

```
┌──────────────┐        HTTPS/JSON        ┌────────────────────┐        JDBC         ┌───────────────┐
│   Angular    │ ────────────────────────▶│   Spring Boot      │ ──────────────────▶ │ PostgreSQL 17 │
│   frontend   │        JWT in headers    │   REST backend     │                     │  (Docker)     │
│ (port 4200)  │                          │   (port 8080)      │                     │  (port 5432)  │
└──────────────┘                          └────────────────────┘                     └───────────────┘
```

All three services run as Docker containers orchestrated by `docker-compose.yml`. The frontend's nginx serves the built Angular bundle; the backend talks to Postgres over the docker network via service name resolution.

### 3.1 Backend layers

```
controller/    REST endpoints — HTTP ↔ DTO translation
   │
service/       Business logic — transactional boundaries, grading, scoring
   │
repository/    Spring Data JPA — database queries
   │
domain/        JPA entities — mapped to tables
```

### 3.2 Cross-cutting

- `config/SecurityConfig` — Spring Security filter chain, CORS, JWT filter registration. Explicit **401 vs 403** split: missing/invalid token → 401, authenticated-but-forbidden → 403. CORS preflight (`OPTIONS`) is always permitted.
- `config/JwtAuthenticationFilter` — reads `Authorization: Bearer …`, validates, sets SecurityContext
- `config/GlobalExceptionHandler` — turns `DataIntegrityViolationException` into a clean `409 {"message":"…"}` (e.g. deleting a category that still has exam history) and wraps `ResponseStatusException` in the same `{"message": …}` shape
- `security/JwtService` — generates/validates HS256 JWTs signed with `JWT_SECRET`
- `service/AnswerNormalizer` — case/whitespace/punctuation/diacritic normalization for lenient matching
- `service/CategoryService.export` — builds an import-compatible JSON payload for a whole category
- `dto/` — request/response records (Java records, immutable). `QuestionImportDto` uses `@JsonInclude(NON_NULL)` so exports omit fields with default values.

### 3.3 Database migrations

All schema changes go through Flyway:
- `V1__init.sql` — initial schema (users, categories, questions, choices, sessions, answers)
- `V2__add_accepted_answers.sql` — multi-spelling support for IDENTIFICATION (new `question_accepted_answers` table; backfills existing answers)
- `V3__new_question_types_and_images.sql` — widens question_type CHECK constraint for TRUE_FALSE / ENUMERATION / MULTI_SELECT, adds `image_url` columns, adds `display_order` to accepted answers
- `V4__matching_and_hint.sql` — adds MATCHING (new `question_match_pairs` table), widens CHECK constraint, adds `hint` column on questions
- `V5__points_and_scoring.sql` — adds `points` + `scoring_mode` to questions and `points_earned` / `points_possible` to sessions and answers; backfills existing rows
- `V6__timer_and_export.sql` — adds `time_limit_minutes` to categories and `expires_at` + `time_expired` to exam_sessions
- `V7__favorites_cloze_ordering.sql` — adds question `favorite` flag and CLOZE / ORDERING types
- `V8__category_favorites_and_review.sql` — pins categories to the top of the list; review-all-flagged flow
- `V9__user_activity_streak.sql` — new `user_activity_days` table for daily streak and study-minute tracking
- `V10__notes_tags_study_time.sql` — private notes on questions, tag tables (later removed), study-time columns
- `V11__remove_tags.sql` — drops the tags system (the design-pass found it added friction without enough benefit)
- `V12__parent_difficulty_reports_exam_date.sql` — `parent_id` on categories (sub-categories), `exam_date` for countdown chip, `difficulty` on questions, `question_reports` table
- `V13__geography_scores.sql` — `geography_scores` table for the Geography Challenge
- `V14__question_images.sql` — multi-image support via `question_images` table (back-compat with legacy single `image_url`)
- `V15__question_updated_at.sql` — `updated_at` timestamp on questions (feeds the "🕐 Recently edited" Manage sort)
- `V16__spaced_repetition.sql` — opt-in per-category `srs_enabled` flag + `question_srs` table for SM-2 state (repetitions, interval, ease factor, next-review timestamp)
- `V17__daily_goal_timers_drill.sql` — `users.daily_goal` for the daily-questions target, `categories.per_question_seconds` for per-question countdown, `drill_scores` table for 60-second drill mode
- `V18__quickfire_mode.sql` — widens `exam_sessions.mode` CHECK constraint to allow `QUICKFIRE`, so Quick-fire Identification rounds can be filtered separately from regular Practice
- `V20__interleaved_and_activity.sql` — widens `exam_sessions.mode` CHECK constraint to allow `INTERLEAVED` (mixed-category practice) and `LEECH_REVIEW` (targeted weak-question review); adds `idx_exam_answers_answered_at` and `idx_exam_sessions_user_started` to speed up heatmap/trends queries.
- `V19__simulation_achievements_weekly.sql` — adds `SIMULATION` to the `exam_sessions.mode` CHECK constraint (for the exam-simulation mode), adds `users.weekly_goal INT` for weekly-goal tracking, creates the `achievements` table for the badge system

Spring Boot runs pending migrations on startup. `spring.jpa.hibernate.ddl-auto: validate` enforces that entities match the schema.

---

## 4. Data Model

### 4.1 Entity-Relationship overview

```
users ──┐
        │ 1
        │
        ▼ many
   exam_sessions ◀────────── categories
        │ 1                       │ 1
        │                         │
        ▼ many                    ▼ many
   exam_answers ────── 1 ──── questions
                                  │ 1
                                  ├─── many ─── question_choices
                                  │              (MC / MULTI_SELECT)
                                  │
                                  ├─── many ─── question_accepted_answers
                                  │              (IDENTIFICATION / ENUMERATION / TRUE_FALSE)
                                  │
                                  └─── many ─── question_match_pairs
                                                 (MATCHING)
```

### 4.2 Tables

#### `users`

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `username` | VARCHAR(50) | UNIQUE, NOT NULL |
| `email` | VARCHAR(255) | UNIQUE, NOT NULL |
| `password_hash` | VARCHAR(255) | bcrypt hash |
| `created_at` | TIMESTAMPTZ | DEFAULT NOW() |

#### `categories`

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `name` | VARCHAR(100) | UNIQUE, NOT NULL |
| `description` | TEXT | Nullable |
| `time_limit_minutes` | INTEGER | **Nullable**; `> 0` CHECK; null = no timer. Applies to actual-mode exams only. |
| `created_at` | TIMESTAMPTZ | DEFAULT NOW() |

#### `questions`

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `category_id` | BIGINT | FK → `categories.id`, CASCADE delete |
| `question_type` | VARCHAR(30) | CHECK IN (`IDENTIFICATION`, `MULTIPLE_CHOICE`, `TRUE_FALSE`, `ENUMERATION`, `MULTI_SELECT`, `MATCHING`) |
| `question_text` | TEXT | The prompt |
| `explanation` | TEXT | Shown after answering; nullable |
| `correct_answer_text` | TEXT | Canonical answer (first accepted spelling for ID, `"true"`/`"false"` for TRUE_FALSE); NULL for MC/MULTI_SELECT/ENUMERATION/MATCHING |
| `image_url` | TEXT | Optional image to display with the question |
| `hint` | TEXT | Optional hint shown with the prompt |
| `points` | NUMERIC(10,2) | Default 1; NOT NULL. Decimals OK. |
| `scoring_mode` | VARCHAR(30) | CHECK IN (`BINARY`, `PARTIAL`, `RIGHT_MINUS_WRONG`); default `BINARY`; NOT NULL |
| `created_at` | TIMESTAMPTZ | DEFAULT NOW() |

Index: `idx_questions_category` on `category_id`.

#### `question_choices`
Used by `MULTIPLE_CHOICE` and `MULTI_SELECT`.

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `question_id` | BIGINT | FK → `questions.id`, CASCADE delete |
| `choice_text` | TEXT | The option text |
| `is_correct` | BOOLEAN | Exactly 1 true for MC; ≥1 true for MULTI_SELECT |
| `display_order` | INTEGER | Order as entered; the exam endpoint shuffles at serve time |
| `image_url` | TEXT | Optional image for this choice |

Index: `idx_choices_question` on `question_id`.

#### `question_accepted_answers`
Used by `IDENTIFICATION` (alternative spellings — OR semantics), `ENUMERATION` (expected items — all-items semantics), and `TRUE_FALSE` (a single row with `"true"` or `"false"`).

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `question_id` | BIGINT | FK → `questions.id`, CASCADE delete |
| `answer_text` | TEXT | One accepted spelling / expected item |
| `display_order` | INTEGER | Stable ordering for display; doesn't affect grading |

Index: `idx_accepted_question` on `question_id`.

#### `question_match_pairs`
Used by `MATCHING`.

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `question_id` | BIGINT | FK → `questions.id`, CASCADE delete |
| `left_text` | TEXT | Left-column item |
| `right_text` | TEXT | Right-column item correctly paired with the left |
| `display_order` | INTEGER | Stable order; serve-time shuffle scrambles both sides independently |

#### `exam_sessions`
Only created for `ACTUAL` mode.

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `user_id` | BIGINT | FK → `users.id` |
| `category_id` | BIGINT | FK → `categories.id` |
| `mode` | VARCHAR(20) | CHECK IN (`PRACTICE`, `ACTUAL`) — in practice always `ACTUAL` here |
| `started_at` | TIMESTAMPTZ | DEFAULT NOW() |
| `completed_at` | TIMESTAMPTZ | Nullable; set by `/complete` |
| `expires_at` | TIMESTAMPTZ | Nullable; set when the category has a timer |
| `time_expired` | BOOLEAN | NOT NULL, default false; flipped to true when the exam closes past `expires_at` |
| `total_questions` | INTEGER | Snapshot at start |
| `correct_count` | INTEGER | Count of questions where points earned > 0 |
| `points_earned` | NUMERIC(10,2) | Sum of per-answer points; NOT NULL default 0 |
| `points_possible` | NUMERIC(10,2) | Sum of per-question max points at start; NOT NULL default 0 |

Index: `idx_sessions_user` on `user_id`.

#### `exam_answers`

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `session_id` | BIGINT | FK → `exam_sessions.id`, CASCADE delete |
| `question_id` | BIGINT | FK → `questions.id`, RESTRICT delete |
| `user_answer` | TEXT | Logged as text (choice text for MC/MULTI_SELECT joined by ", "; typed string for ID/TF; CSV for ENUMERATION; `left → right; …` for MATCHING) |
| `is_correct` | BOOLEAN | True iff fully correct (all right, nothing wrong) |
| `points_earned` | NUMERIC(10,2) | Actual score for this answer after scoring mode applied |
| `points_possible` | NUMERIC(10,2) | Snapshot of the question's points at the time it was asked |
| `answered_at` | TIMESTAMPTZ | DEFAULT NOW() |

Index: `idx_answers_session` on `session_id`.

### 4.3 Design notes

- **No junction table between sessions and questions.** Questions attempted are inferred from `exam_answers`. Abandoned sessions only record answers that were actually submitted.
- **TIMESTAMPTZ everywhere.** Backend writes in UTC (Hibernate configured for it). No "which timezone was this saved in?" problem.
- **CASCADE vs RESTRICT on exam_answers.question_id.** Deleting a session → cascade-deletes its answers. Deleting a question still-referenced by any answer → RESTRICT, returns 409. You'd delete the referencing sessions first.
- **Dual-purpose `question_accepted_answers` table.** Used both for identification spellings (OR match) and enumeration expected items (all-items match). The question's `question_type` tells the service how to interpret the rows.
- **`correct_answer_text` is for display.** The authoritative accepted answers live in `question_accepted_answers`. For legacy rows this column may still carry the actual answer; the service has a fallback.
- **Points snapshot on each answer.** `exam_answers.points_possible` is captured at answer time so that changing a question's point value later doesn't rewrite history.
- **Timer is server-authoritative.** The frontend shows the countdown and auto-submits locally, but the backend also validates `expires_at` on each submit (3-second grace). A user can't pause the timer by closing the tab.

---

## 5. REST API — summary

For request/response shapes see [API.md](./API.md). Below is just the endpoint inventory.

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`

### Categories
- `GET  /api/categories` — list all with question counts and timer setting
- `GET  /api/categories/{id}` — single
- `GET  /api/categories/{id}/questions` — all questions with answer data (admin view)
- `GET  /api/categories/{id}/export` — download as import-compatible JSON
- `PUT  /api/categories/{id}` — rename / update description / set timer
- `DELETE /api/categories/{id}` — cascade-delete category + questions + sessions

### Questions
- `GET  /api/questions/{id}` — admin view with correct answer
- `POST /api/questions` — create one
- `PUT  /api/questions/{id}` — update (type immutable)
- `DELETE /api/questions/{id}`

### Imports
- `POST /api/import/questions` — batch, atomic

### Exams
- `POST /api/exams/start` — new exam (`questionLimit` optional; default = all)
- `POST /api/exams/answer` — submit one answer, get feedback with points
- `POST /api/exams/{sessionId}/complete` — mark complete, finalize score
- `GET  /api/exams/history` — list past actual-mode sessions (summary)
- `GET  /api/exams/sessions/{sessionId}` — full question-by-question breakdown
- `DELETE /api/exams/{sessionId}` — remove from history

---

## 6. Authentication Flow

```
1. Client → POST /api/auth/login { username, password }
2. Server validates bcrypt hash
3. Server generates HS256 JWT signed with JWT_SECRET
   Payload: { sub: <username>, iat: <now>, exp: <now + 24h> }
4. Client stores token in localStorage
5. Client sends on every request: Authorization: Bearer <token>
6. JwtAuthenticationFilter intercepts, validates signature + expiry
7. Sets SecurityContext with username as principal
8. @AuthenticationPrincipal String username in controllers receives it
```

**401 vs 403 (important):**
- A missing / invalid / expired token → **401 Unauthorized** (via a custom `authenticationEntryPoint`)
- An authenticated user hitting something not theirs or action-forbidden → **403 Forbidden**

The Angular `authInterceptor` auto-attaches the Bearer header and on **401 only** clears localStorage and sends the user back to `/login`. A 403 is surfaced as an error message on the page — e.g., "Can't delete this: it's referenced by past exam history." This split fixed the earlier bug where any 403 (including a legit FK-conflict) would log the user out.

The filter does not DB-look-up the user on every request — it trusts the JWT. For a logout-before-expiry use case you'd add a token blacklist or switch to short-lived + refresh tokens.

---

## 7. Grading & scoring (per type)

All implemented in `service/ExamService.java`, dispatched from `submitAnswer()`. Each type's grader returns an `AnswerOutcome { totalExpected, correctCount, wrongCount }`. The scorer then combines that with the question's `points` and `scoringMode` to produce the final `pointsEarned`.

### IDENTIFICATION
```
matched = ∃ a ∈ question.accepted_answers : normalize(user_answer) == normalize(a)
(totalExpected, correctCount, wrongCount) = (1, matched?1:0, matched?0:1)
```

### MULTIPLE_CHOICE
```
(1, chosen.is_correct?1:0, chosen.is_correct?0:1)
```

### TRUE_FALSE
```
(1, normalize(user)==normalize(stored)?1:0, inverse)
```

### ENUMERATION
```
user_set     = { normalize(x) : x ∈ user_items }
expected_set = { normalize(a) : a ∈ question.accepted_answers }

correctCount = |expected_set ∩ user_set|
wrongCount   = |user_set − expected_set|
totalExpected = |expected_set|
```
`correctItems` / `missedItems` / `extraItems` lists also returned for the UI.

### MULTI_SELECT
```
user_set    = Set(user.choiceIds)
correct_set = { c.id : c ∈ question.choices, c.is_correct }

correctCount = |correct_set ∩ user_set|
wrongCount   = |user_set − correct_set|
totalExpected = |correct_set|
```

### MATCHING
```
Each submitted pair (left_id, right_id): correct iff left_id == right_id
                                         (match_pair rows share id across the pair).

correctCount = Σ[left_id == right_id]
wrongCount   = Σ[left_id != right_id]
totalExpected = number of pairs on the question
```

### Final score
```
fullyCorrect = (correctCount == totalExpected && wrongCount == 0)

pointsEarned:
  BINARY             → fullyCorrect ? points : 0
  PARTIAL            → (correctCount / totalExpected) * points
  RIGHT_MINUS_WRONG  → max(0, (correctCount - wrongCount) / totalExpected) * points
```
Stored with scale 2, `HALF_UP` rounding.

---

## 8. Frontend architecture

- **Standalone components + signals** (Angular 19 idiomatic)
- **Lazy-loaded routes** — each page is its own bundle (`loadComponent`)
- **`authInterceptor`** — attaches Bearer on every request; **401 only** → auto-logout. 403 and other errors surface to the component.
- **`authGuard`** — blocks all non-auth routes when logged out
- **No UI library** — pure SCSS with a small design system in `styles.scss` (buttons / cards / forms)
- **Token in localStorage** — survives page refresh

Key pages:
- `/login`, `/register`
- `/categories` — question banks + Practice / Take-exam / Manage (⚙︎) / Export (⬇) actions + length picker + timer badge
- `/import` — upload or paste JSON
- `/manage/:categoryId` — rename/delete/export category, set timer, add/edit/delete questions. Edit opens inline below the question row (no scroll-to-top).
- `/exam/:categoryId/:mode?limit=N` — question-at-a-time exam runner, with live countdown badge when the category has a timer
- `/history` — past sessions table with points, verdict, View / ✕ actions
- `/history/:sessionId` — full per-question breakdown with points per question

Native HTML5 drag-and-drop API is used for MATCHING (no Angular CDK).

---

## 9. Extensibility

### 9.1 Adding a new question type

Three places:

1. **`domain/QuestionType.java`** — add the enum value.
2. **New Flyway migration** (e.g., `V7__new_type.sql`): widen the CHECK constraint on `questions.question_type`, add any new tables/columns the type needs.
3. **`service/ExamService.java`** — add a case to `submitAnswer()`'s dispatch to a new grader returning an `AnswerOutcome`, and extend `toQuestionDto()` to serialize the type's shape to the client.
4. **Frontend** — extend `QuestionType` in `exam.model.ts`, add a rendering branch in `exam.component.html` and an editor branch in `manage.component.html`.
5. **Sample JSON** in `samples/` so you have a known-good test file.

### 9.2 Per-question metadata (tags, difficulty)
Add columns to `questions` via a new migration. Extend `Question` entity and the import/create/update DTOs. Add UI fields in the Manage form.

### 9.3 Spaced repetition / weakness tracking
Add a `user_question_stats` table keyed on `(user_id, question_id)` with `times_correct`, `times_incorrect`, `last_seen_at`. In the exam start query, weight question selection by those stats.

### 9.4 Public / shared question banks
Export already produces an import-compatible JSON. The next step would be a lightweight directory or share link (publish/subscribe to categories), but it's not needed for a local app with friends.

---

## 10. Environment Variables

All read from `.env` at the project root (loaded via `spring.config.import` in `application.yml`).

| Variable | Default | Purpose |
|---|---|---|
| `DB_HOST` | `localhost` | Postgres host (overridden to `postgres` inside the compose network) |
| `DB_PORT` | `5432` | Postgres port (user may use 5433 to avoid clash with a native install) |
| `DB_NAME` | `exam_practice` | DB name |
| `DB_USER` | `postgres` | DB user |
| `DB_PASSWORD` | *(required)* | Set in `.env` |
| `JWT_SECRET` | *(required)* | HS256 signing key, min 32 bytes |
| `JWT_EXPIRATION_MS` | `86400000` (24h) | Token lifetime |

---

## 11. What's NOT in this version (deliberately)

- **Email verification / password reset** — local app
- **Role-based access** — single-user mental model
- **Token refresh** — tokens are long-lived enough
- **Rate limiting** — local app
- **Caching** — question counts are cheap; add Caffeine when needed
- **Pagination** — question banks are small; add `Pageable` when they grow
- **Soft delete** — hard deletes with CASCADE/RESTRICT are fine at this scale
- **File upload for images** — images are referenced by URL only
- **Multi-blank fill-in-the-blank** — not implemented (schema would need per-blank storage)
- **Ordering / ranking question type** — not implemented
- **Shared cross-user categories** — bank sharing goes via JSON export/import for now

Add any of these when they become necessary, not before.
