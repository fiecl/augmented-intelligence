# Exam Practice App — Design Document

A detailed reference for the architecture, data model, API, and extensibility of this application. See [README.md](./README.md) for setup and run instructions.

---

## 1. Purpose

A local self-study tool to let you practice knowledge-testing exams you've designed yourself. You upload a bank of questions (as JSON) organized by category, then take exams against them — in two modes, with immediate feedback.

---

## 2. Features

### 2.1 Accounts
- Register with username + email + password
- Login returns a JWT (valid for 24h by default, configurable in `.env` via `JWT_EXPIRATION_MS`)
- All subsequent calls require `Authorization: Bearer <token>`
- Passwords are stored as bcrypt hashes (never plain text)

### 2.2 Question categories
- Every question belongs to one category (e.g., "AWS Solutions Architect", "Spring Boot Basics")
- Categories are created on-demand during JSON import — no need to create them beforehand
- Listing categories returns each with its current question count

### 2.3 Question types
Currently supported:
- **`IDENTIFICATION`** — free-text answer; compared case-insensitively, whitespace trimmed
- **`MULTIPLE_CHOICE`** — configurable number of choices (minimum 2), exactly one correct

Adding more types (e.g., `TRUE_FALSE`, `MULTI_SELECT`, `FILL_IN_BLANK`) is a 3-step change: see §8 Extensibility.

### 2.4 Exam modes
- **`PRACTICE`** — questions are served, graded, feedback shown, but **nothing is persisted**. Ephemeral.
- **`ACTUAL`** — an `exam_sessions` row is created on start, each answer is logged in `exam_answers`, and your score is tracked and retrievable via history.

### 2.5 Immediate feedback
On every answer submission (practice AND actual), the API returns:
- Whether you got it right
- What the correct answer was
- The explanation you provided during import

This is by design — practice should teach, not just test.

### 2.6 Question bank upload
Upload a JSON file at `POST /api/import/questions`. Repeated uploads **append** (don't replace). See §6 for the schema.

### 2.7 Exam history (actual mode only)
`GET /api/exams/history` returns your past actual-mode sessions, newest first, with scores.

---

## 3. Architecture

```
┌──────────────┐        HTTPS/JSON        ┌────────────────────┐        JDBC         ┌───────────────┐
│   Angular    │ ────────────────────────▶│   Spring Boot      │ ──────────────────▶ │ PostgreSQL 17 │
│   frontend   │        JWT in headers    │   REST backend     │                     │  (Docker)     │
│ (port 4200)  │                          │   (port 8080)      │                     │  (port 5433)  │
└──────────────┘                          └────────────────────┘                     └───────────────┘
```

### 3.1 Backend layers

```
controller/    REST endpoints — HTTP ↔ DTO translation
   │
service/       Business logic — transactional boundaries
   │
repository/    Spring Data JPA — database queries
   │
domain/        JPA entities — mapped to tables
```

### 3.2 Cross-cutting

- `config/SecurityConfig` — Spring Security filter chain, CORS, JWT filter registration
- `config/JwtAuthenticationFilter` — reads `Authorization: Bearer ...`, validates, sets SecurityContext
- `security/JwtService` — generates/validates HS256 JWTs signed with `JWT_SECRET`
- `dto/` — request/response records (Java records, immutable)

### 3.3 Database migrations

All schema changes go through Flyway:
- `src/main/resources/db/migration/V1__init.sql` — initial schema
- Future changes: `V2__add_tags.sql`, `V3__add_difficulty.sql`, etc.
- Spring Boot runs pending migrations on startup — never do `ddl-auto: create` or `update` in this project (we're on `validate`)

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
                                  ▼ many
                          question_choices
```

### 4.2 Tables

#### `users`
Stores accounts.

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | Auto-increment |
| `username` | VARCHAR(50) | UNIQUE, NOT NULL |
| `email` | VARCHAR(255) | UNIQUE, NOT NULL |
| `password_hash` | VARCHAR(255) | bcrypt hash, NOT NULL |
| `created_at` | TIMESTAMPTZ | DEFAULT NOW() |

#### `categories`
Groups questions by topic/exam.

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `name` | VARCHAR(100) | UNIQUE, NOT NULL |
| `description` | TEXT | Nullable |
| `created_at` | TIMESTAMPTZ | DEFAULT NOW() |

#### `questions`
A single testable item.

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `category_id` | BIGINT | FK → `categories.id`, CASCADE delete |
| `question_type` | VARCHAR(30) | `IDENTIFICATION` or `MULTIPLE_CHOICE` (CHECK constraint) |
| `question_text` | TEXT | The prompt |
| `explanation` | TEXT | Shown as feedback after answering; nullable |
| `correct_answer_text` | TEXT | Used only for `IDENTIFICATION`; NULL for `MULTIPLE_CHOICE` |
| `created_at` | TIMESTAMPTZ | DEFAULT NOW() |

Index: `idx_questions_category` on `category_id`.

#### `question_choices`
Only relevant for `MULTIPLE_CHOICE` questions.

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `question_id` | BIGINT | FK → `questions.id`, CASCADE delete |
| `choice_text` | TEXT | The option shown to the user |
| `is_correct` | BOOLEAN | Exactly one per question should be true (enforced at import time) |
| `display_order` | INTEGER | For stable ordering of choices |

Index: `idx_choices_question` on `question_id`.

#### `exam_sessions`
Only created for `ACTUAL` mode exams.

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `user_id` | BIGINT | FK → `users.id` |
| `category_id` | BIGINT | FK → `categories.id` |
| `mode` | VARCHAR(20) | `PRACTICE` or `ACTUAL` (CHECK) — but practice sessions aren't stored, so in practice this is always `ACTUAL` |
| `started_at` | TIMESTAMPTZ | DEFAULT NOW() |
| `completed_at` | TIMESTAMPTZ | Nullable; set by `/complete` endpoint |
| `total_questions` | INTEGER | Set at start |
| `correct_count` | INTEGER | Incremented per correct answer |

Index: `idx_sessions_user` on `user_id`.

#### `exam_answers`
One row per answered question in an actual exam.

| Column | Type | Notes |
|---|---|---|
| `id` | BIGSERIAL PK | |
| `session_id` | BIGINT | FK → `exam_sessions.id`, CASCADE delete |
| `question_id` | BIGINT | FK → `questions.id`, RESTRICT delete (keep answer history) |
| `user_answer` | TEXT | Either the chosen choice text or the typed identification answer |
| `is_correct` | BOOLEAN | Computed at submit time |
| `answered_at` | TIMESTAMPTZ | DEFAULT NOW() |

Index: `idx_answers_session` on `session_id`.

### 4.3 Design notes

- **No junction table between exam_sessions and questions.** The questions attempted in a session are inferred from the `exam_answers` rows. If you abandon a session mid-exam, only the answered questions are recorded.
- **Why `TIMESTAMPTZ` everywhere.** Timezone-aware timestamps avoid the "what time zone was this saved in?" problem. The backend writes in UTC (Hibernate configured for it).
- **Why `CASCADE` vs `RESTRICT` on answers.** Deleting a session should delete its answers (CASCADE). But deleting a question that's been answered in past exams shouldn't quietly erase history (RESTRICT) — you'd have to delete the exams first, or soft-delete the question.

---

## 5. REST API Reference

Base URL: `http://localhost:8080`

All endpoints require `Authorization: Bearer <JWT>` **except** the two auth endpoints.

### 5.1 Authentication

#### `POST /api/auth/register`
```json
Request:  { "username": "fiecl", "email": "me@example.com", "password": "test1234" }
Response: { "token": "eyJhbG...", "tokenType": "Bearer", "expiresInMs": 86400000, "username": "fiecl" }
```
Errors: `409 Conflict` if username or email already exists.

#### `POST /api/auth/login`
```json
Request:  { "username": "fiecl", "password": "test1234" }
Response: same shape as register
```
Errors: `401 Unauthorized` on bad credentials.

### 5.2 Categories

#### `GET /api/categories`
Returns all categories with current question counts.
```json
Response: [
  { "id": 1, "name": "Spring Boot Basics", "description": null, "questionCount": 4 }
]
```

### 5.3 Import

#### `POST /api/import/questions`
Uploads a question bank (see §6 for shape).
```json
Response: { "imported": 4, "category": "Spring Boot Basics" }
```
Errors: `400 Bad Request` if validation fails (missing answer for identification, wrong number of correct choices, etc.)

### 5.4 Exams

#### `POST /api/exams/start`
```json
Request:  { "categoryId": 1, "mode": "PRACTICE", "questionLimit": 10 }
Response: {
  "sessionId": null,              // null in PRACTICE; a number in ACTUAL
  "mode": "PRACTICE",
  "categoryId": 1,
  "categoryName": "Spring Boot Basics",
  "startedAt": "2026-12-06T07:40:00Z",
  "completedAt": null,
  "totalQuestions": 4,
  "correctCount": 0,
  "questions": [
    {
      "id": 7,
      "type": "MULTIPLE_CHOICE",
      "text": "Which annotation marks a class as a REST controller?",
      "choices": [
        { "id": 25, "text": "@Controller" },
        { "id": 26, "text": "@RestController" }
      ]
    },
    {
      "id": 9,
      "type": "IDENTIFICATION",
      "text": "What is the default Spring Boot web port?",
      "choices": []
    }
  ]
}
```
Notes:
- `choices` never include `is_correct` — the client can't peek at the answer.
- `questionLimit` is optional; defaults to 10.
- Questions are randomized per session.

#### `POST /api/exams/answer`
```json
Request:
{
  "sessionId": 42,          // omit (null) for PRACTICE
  "questionId": 7,
  "choiceId": 26,           // for MULTIPLE_CHOICE
  "textAnswer": "8080"      // for IDENTIFICATION
}

Response:
{
  "questionId": 7,
  "correct": true,
  "correctAnswer": "@RestController",
  "explanation": "@RestController combines @Controller + @ResponseBody..."
}
```

#### `POST /api/exams/{sessionId}/complete`
Marks an actual-mode session as complete, sets `completed_at`, returns the final score.

#### `GET /api/exams/history`
Returns your past `ACTUAL` exam sessions, newest first. `questions` field is empty here (summary only).

---

## 6. JSON Import Format

```json
{
  "category": "Spring Boot Basics",
  "questions": [
    {
      "type": "MULTIPLE_CHOICE",
      "text": "Which annotation marks a class as a REST controller?",
      "explanation": "@RestController combines @Controller + @ResponseBody.",
      "choices": [
        { "text": "@Controller", "correct": false },
        { "text": "@RestController", "correct": true },
        { "text": "@Service", "correct": false },
        { "text": "@Component", "correct": false }
      ]
    },
    {
      "type": "IDENTIFICATION",
      "text": "What is the default port for a Spring Boot web application?",
      "explanation": "Spring Boot binds to 8080 by default.",
      "answer": "8080"
    }
  ]
}
```

### Validation rules enforced at import:
- `MULTIPLE_CHOICE`: must have **≥ 2** choices, **exactly 1** must have `"correct": true`
- `IDENTIFICATION`: must have a non-blank `"answer"` field
- Fails the whole batch atomically — if any one question is malformed, nothing is inserted (transactional)

---

## 7. Authentication Flow

```
1. Client → POST /api/auth/login { username, password }
2. Server validates bcrypt hash
3. Server generates HS256 JWT signed with JWT_SECRET
   Payload: { sub: <username>, iat: <now>, exp: <now + 24h> }
4. Client stores token (localStorage / memory)
5. Client sends on every request: Authorization: Bearer <token>
6. JwtAuthenticationFilter intercepts, validates signature + expiry
7. Sets SecurityContext with username as principal
8. @AuthenticationPrincipal String username in controllers receives it
```

**Note:** The current filter does **not** load the user from DB on every request — it trusts the JWT. If you need to invalidate tokens before expiry (e.g., logout), you'd add a token blacklist or short expiry + refresh tokens.

---

## 8. Extensibility

### 8.1 Adding a new question type (e.g., `TRUE_FALSE`)

Three places to touch:

1. **`domain/QuestionType.java`** — add `TRUE_FALSE` to the enum
2. **New Flyway migration** `V2__add_true_false.sql`:
   ```sql
   ALTER TABLE questions DROP CONSTRAINT chk_question_type;
   ALTER TABLE questions ADD CONSTRAINT chk_question_type
     CHECK (question_type IN ('IDENTIFICATION', 'MULTIPLE_CHOICE', 'TRUE_FALSE'));
   ```
3. **`service/ExamService.submitAnswer()`** — add a branch for grading the new type, and in `service/QuestionImportService` validate the import shape

### 8.2 Adding exam-level config (timer, pass threshold, etc.)
Add columns to `exam_sessions` in a new migration. Add fields to `StartExamRequest` and `ExamSession`.

### 8.3 Reviewing past attempts in detail
`exam_answers` already stores everything needed. Add `GET /api/exams/{sessionId}` returning the full session with question-by-question breakdown.

### 8.4 Practice mode tracking (optional future feature)
Currently practice sessions aren't stored. If you later want "questions you keep getting wrong" tracking, create a separate `practice_attempts` table keyed on `(user_id, question_id)` with a counter — avoids polluting `exam_sessions` and keeps practice fast.

---

## 9. Backend Project Structure

```
backend/
├── pom.xml
└── src/
    ├── main/
    │   ├── java/com/fiecl/exampractice/
    │   │   ├── ExamPracticeApplication.java        ← @SpringBootApplication entry point
    │   │   ├── config/
    │   │   │   ├── SecurityConfig.java             ← filter chain, CORS, password encoder
    │   │   │   └── JwtAuthenticationFilter.java    ← per-request token validation
    │   │   ├── controller/
    │   │   │   ├── AuthController.java             ← /api/auth/*
    │   │   │   ├── CategoryController.java         ← /api/categories
    │   │   │   ├── ExamController.java             ← /api/exams/*
    │   │   │   └── ImportController.java           ← /api/import/questions
    │   │   ├── domain/
    │   │   │   ├── User.java
    │   │   │   ├── Category.java
    │   │   │   ├── Question.java                   ← has @OneToMany choices
    │   │   │   ├── QuestionChoice.java
    │   │   │   ├── QuestionType.java               ← enum
    │   │   │   ├── ExamMode.java                   ← enum (PRACTICE/ACTUAL)
    │   │   │   ├── ExamSession.java                ← has @OneToMany answers
    │   │   │   └── ExamAnswer.java
    │   │   ├── dto/                                ← Java records, immutable
    │   │   │   ├── RegisterRequest.java
    │   │   │   ├── LoginRequest.java
    │   │   │   ├── AuthResponse.java
    │   │   │   ├── CategoryDto.java
    │   │   │   ├── QuestionDto.java                ← what the client sees (no is_correct)
    │   │   │   ├── ChoiceDto.java
    │   │   │   ├── StartExamRequest.java
    │   │   │   ├── SubmitAnswerRequest.java
    │   │   │   ├── AnswerResultDto.java            ← immediate feedback
    │   │   │   ├── ExamSessionDto.java
    │   │   │   └── QuestionImportDto.java          ← upload shape
    │   │   ├── repository/
    │   │   │   ├── UserRepository.java
    │   │   │   ├── CategoryRepository.java
    │   │   │   ├── QuestionRepository.java         ← has native random query
    │   │   │   ├── ExamSessionRepository.java
    │   │   │   └── ExamAnswerRepository.java
    │   │   ├── security/
    │   │   │   └── JwtService.java                 ← sign/validate tokens
    │   │   └── service/
    │   │       ├── AuthService.java                ← register/login
    │   │       ├── CategoryService.java
    │   │       ├── QuestionImportService.java      ← validates + persists upload
    │   │       └── ExamService.java                ← start/answer/complete/history
    │   └── resources/
    │       ├── application.yml                     ← config, reads .env
    │       └── db/migration/
    │           └── V1__init.sql                    ← schema
    └── test/
        └── java/com/fiecl/exampractice/
            └── ExamPracticeApplicationTests.java
```

---

## 10. Environment Variables

All read from `.env` at the project root (loaded via `spring.config.import` in `application.yml`).

| Variable | Default | Purpose |
|---|---|---|
| `DB_HOST` | `localhost` | Postgres host |
| `DB_PORT` | `5432` | Postgres port (we're using 5433 to avoid conflict with native install) |
| `DB_NAME` | `exam_practice` | Database name |
| `DB_USER` | `postgres` | DB user |
| `DB_PASSWORD` | *(required)* | DB password — set in `.env` |
| `JWT_SECRET` | *(required)* | Signing secret, min 32 bytes |
| `JWT_EXPIRATION_MS` | `86400000` (24h) | Token lifetime |

---

## 11. What's NOT in this version (deliberately)

- **Email verification** — local app, not needed
- **Password reset** — local app
- **Role-based access** — single-user mental model
- **Token refresh** — tokens are long-lived enough
- **Rate limiting** — local app
- **Caching** — question counts are cheap; add Caffeine later if needed
- **Pagination** — question banks are small; add `Pageable` support when they grow
- **Soft delete** — hard deletes with `CASCADE`/`RESTRICT` are fine at this scale
- **Audit log** — `created_at` columns are enough

Add any of these when they become necessary, not before.
