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
- Full CRUD via the Manage page: rename / delete

### 2.3 Question types

| Type | Shape | Submit field | Grading |
|---|---|---|---|
| `IDENTIFICATION` | short text answer | `textAnswer` | normalized match vs any accepted spelling |
| `MULTIPLE_CHOICE` | choose one of N | `choiceId` | the `is_correct` flag of chosen choice |
| `TRUE_FALSE` | true / false | `textAnswer` ("true"/"false") | normalized match vs stored bool string |
| `ENUMERATION` | list N items | `textAnswers` (array) | normalized SET equality vs expected items |
| `MULTI_SELECT` | check all that apply | `choiceIds` (array) | SET equality vs correct choice IDs |

Adding a new type is a 3-step change — see §9 Extensibility.

### 2.4 Lenient answer matching (ID / TRUE_FALSE / ENUMERATION)
Both user input and stored answers are normalized before comparison:
- Lowercased
- Unicode diacritics stripped (`brasília` → `brasilia`)
- Punctuation stripped (except hyphens)
- Internal whitespace collapsed; leading/trailing trimmed

So `"Amazon RDS"`, `"amazon rds"`, `"  AMAZON   RDS!  "` all match the same stored answer. Implementation: `service/AnswerNormalizer.java`.

### 2.5 Image support (any type)
Questions can carry an `imageUrl`. MC/MULTI_SELECT choices can each carry their own `imageUrl`. Any public URL or `data:` URI; served inline by the frontend.

### 2.6 Exam modes
- **`PRACTICE`** — questions served and graded; feedback shown; **nothing persisted**
- **`ACTUAL`** — session row created; each answer logged; score tracked; appears in history

### 2.7 Configurable exam length
`POST /api/exams/start` accepts an optional `questionLimit`. If omitted, **all questions in the category** are served (randomized, no repeats within an attempt). The Categories page offers 5 / 10 / 20 / 50 / All.

### 2.8 Choice shuffling
`MULTIPLE_CHOICE` and `MULTI_SELECT` choices are shuffled per request so position isn't a cue.

### 2.9 Immediate feedback
Every answer submission returns:
- Whether it was correct
- The canonical correct answer (text)
- Your own uploaded explanation
- For `ENUMERATION`: which items you got right, missed, or added extra
- For `MULTI_SELECT` / `MULTIPLE_CHOICE`: all correct choice IDs

### 2.10 Exam history
- `GET /api/exams/history` — all your past actual-mode sessions (summary)
- `GET /api/exams/sessions/{id}` — full per-question breakdown with your answers, verdicts, and the correct answers
- `DELETE /api/exams/{id}` — remove one session from your history

### 2.11 Question bank upload
`POST /api/import/questions` takes a single JSON with a `category` and an array of `questions` of any type mix. Repeated uploads append to the same category.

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
service/       Business logic — transactional boundaries, grading
   │
repository/    Spring Data JPA — database queries
   │
domain/        JPA entities — mapped to tables
```

### 3.2 Cross-cutting

- `config/SecurityConfig` — Spring Security filter chain, CORS, JWT filter registration
- `config/JwtAuthenticationFilter` — reads `Authorization: Bearer …`, validates, sets SecurityContext
- `security/JwtService` — generates/validates HS256 JWTs signed with `JWT_SECRET`
- `service/AnswerNormalizer` — case/whitespace/punctuation/diacritic normalization for lenient matching
- `dto/` — request/response records (Java records, immutable)

### 3.3 Database migrations

All schema changes go through Flyway:
- `V1__init.sql` — initial schema (users, categories, questions, choices, sessions, answers)
- `V2__add_accepted_answers.sql` — multi-spelling support for IDENTIFICATION (new `question_accepted_answers` table; backfills existing answers)
- `V3__new_question_types_and_images.sql` — widens question_type CHECK constraint for the 3 new types, adds `image_url` columns, adds `display_order` to accepted answers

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
                                  │
                                  ├─── many ─── question_choices
                                  │              (MC / MULTI_SELECT)
                                  │
                                  └─── many ─── question_accepted_answers
                                                 (IDENTIFICATION / ENUMERATION / TRUE_FALSE)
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
| `created_at` | TIMESTAMPTZ | DEFAULT NOW() |

#### `questions`

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `category_id` | BIGINT | FK → `categories.id`, CASCADE delete |
| `question_type` | VARCHAR(30) | CHECK IN (`IDENTIFICATION`, `MULTIPLE_CHOICE`, `TRUE_FALSE`, `ENUMERATION`, `MULTI_SELECT`) |
| `question_text` | TEXT | The prompt |
| `explanation` | TEXT | Shown after answering; nullable |
| `correct_answer_text` | TEXT | Canonical answer (first accepted spelling for ID, `"true"`/`"false"` for TRUE_FALSE); NULL for MC/MULTI_SELECT/ENUMERATION |
| `image_url` | TEXT | Optional image to display with the question |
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
Used by `IDENTIFICATION` (alternative spellings — OR semantics), `ENUMERATION` (expected items — AND-all semantics), and `TRUE_FALSE` (a single row with `"true"` or `"false"`).

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `question_id` | BIGINT | FK → `questions.id`, CASCADE delete |
| `answer_text` | TEXT | One accepted spelling / expected item |
| `display_order` | INTEGER | Stable ordering for display; doesn't affect grading |

Index: `idx_accepted_question` on `question_id`.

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
| `total_questions` | INTEGER | Snapshot at start |
| `correct_count` | INTEGER | Incremented per correct answer |

Index: `idx_sessions_user` on `user_id`.

#### `exam_answers`

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `session_id` | BIGINT | FK → `exam_sessions.id`, CASCADE delete |
| `question_id` | BIGINT | FK → `questions.id`, RESTRICT delete |
| `user_answer` | TEXT | Logged as text (choice text for MC/MULTI_SELECT joined by ", "; typed string for ID/TF; CSV for ENUMERATION) |
| `is_correct` | BOOLEAN | Computed at submit time |
| `answered_at` | TIMESTAMPTZ | DEFAULT NOW() |

Index: `idx_answers_session` on `session_id`.

### 4.3 Design notes

- **No junction table between sessions and questions.** Questions attempted are inferred from `exam_answers`. Abandoned sessions only record answers that were actually submitted.
- **TIMESTAMPTZ everywhere.** Backend writes in UTC (Hibernate configured for it). No "which timezone was this saved in?" problem.
- **CASCADE vs RESTRICT on exam_answers.question_id.** Deleting a session → cascade-deletes its answers. Deleting a question still-referenced by any answer → RESTRICT, returns 409. You'd delete the referencing sessions first.
- **Dual-purpose `question_accepted_answers` table.** Used both for identification spellings (OR match) and enumeration expected items (AND-all match). The question's `question_type` tells the service how to interpret the rows.
- **`correct_answer_text` is for display.** The authoritative accepted answers live in `question_accepted_answers`. For legacy rows this column may still carry the actual answer; the service has a fallback.

---

## 5. REST API — summary

For request/response shapes see [API.md](./API.md). Below is just the endpoint inventory.

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`

### Categories
- `GET  /api/categories` — list all with question counts
- `GET  /api/categories/{id}` — single
- `GET  /api/categories/{id}/questions` — all questions with answer data (admin view)
- `PUT  /api/categories/{id}` — rename / update description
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
- `POST /api/exams/answer` — submit one answer, get feedback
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

The Angular `authInterceptor` auto-attaches the Bearer header and on **401 or 403** clears localStorage and sends the user back to `/login` — handles expired tokens gracefully.

The filter does not DB-look-up the user on every request — it trusts the JWT. For a logout-before-expiry use case you'd add a token blacklist or switch to short-lived + refresh tokens.

---

## 7. Grading logic (per type)

All implemented in `service/ExamService.java`, dispatched from `submitAnswer()`.

### IDENTIFICATION
```
normalize(user_answer) in { normalize(a) : a ∈ question.accepted_answers }
```
`correctAnswer` returned = `question.correct_answer_text` (canonical).

### MULTIPLE_CHOICE
```
chosen_choice.is_correct == true
```
`correctChoiceIds` returned so the UI can highlight the right one.

### TRUE_FALSE
```
normalize(user_answer) == normalize(question.correct_answer_text)   // "true" | "false"
```

### ENUMERATION
```
user_set  = { normalize(x) : x ∈ user_items }
expected_set = { normalize(a) : a ∈ question.accepted_answers }

correct    = (user_set == expected_set)
correctItems  = overlap
missedItems   = expected - user
extraItems    = user - expected
```
All four lists are returned so the UI can show rich feedback.

### MULTI_SELECT
```
user_set    = Set(user.choiceIds)
correct_set = { c.id : c ∈ question.choices, c.is_correct }

correct = (user_set == correct_set)
```
No partial credit — must match the correct set exactly.

---

## 8. Frontend architecture

- **Standalone components + signals** (Angular 19 idiomatic)
- **Lazy-loaded routes** — each page is its own bundle (`loadComponent`)
- **`authInterceptor`** — attaches Bearer on every request; 401/403 → auto-logout
- **`authGuard`** — blocks all non-auth routes when logged out
- **No UI library** — pure SCSS with a small design system in `styles.scss` (buttons / cards / forms)
- **Token in localStorage** — survives page refresh

Key pages:
- `/login`, `/register`
- `/categories` — question banks + Practice / Take-exam / Manage (⚙︎) actions + length picker
- `/import` — upload or paste JSON
- `/manage/:categoryId` — rename/delete category, add/edit/delete questions
- `/exam/:categoryId/:mode?limit=N` — question-at-a-time exam runner
- `/history` — past sessions table with View / ✕ actions
- `/history/:sessionId` — full per-question breakdown

---

## 9. Extensibility

### 9.1 Adding a new question type (example: `MATCHING`)

Three places:

1. **`domain/QuestionType.java`** — add the enum value.
2. **New Flyway migration** (`V4__add_matching.sql`): widen the CHECK constraint, add any new tables/columns the type needs.
3. **`service/ExamService.java`** — add a case to `submitAnswer()`'s switch for grading, and extend `toQuestionDto()` to serialize the type's shape to the client.
4. **Frontend** — extend `QuestionType` in `exam.model.ts`, add a rendering branch in `exam.component.html` and an editor branch in `manage.component.html`.
5. **Sample JSON** in `samples/` so you have a known-good test file.

### 9.2 Per-question metadata (difficulty, tags, time-limit)
Add columns to `questions` via a new migration. Extend `Question` entity and the import/create/update DTOs. Add UI fields in the Manage form.

### 9.3 Partial credit for MULTI_SELECT / ENUMERATION
Currently binary (all-or-nothing). To add partial credit: in the grading, compute `score = correct_items / expected_items` and persist as a decimal on `exam_answers`. Change `exam_sessions.correct_count` to a `points` numeric column.

### 9.4 Spaced repetition / weakness tracking
Add a `user_question_stats` table keyed on `(user_id, question_id)` with `times_correct`, `times_incorrect`, `last_seen_at`. In the exam start query, weight question selection by those stats.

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
- **Partial credit** — grading is binary
- **Multi-blank fill-in-the-blank** — not implemented (schema would need per-blank storage)
- **Matching / ordering types** — not implemented

Add any of these when they become necessary, not before.
