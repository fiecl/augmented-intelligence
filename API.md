# API Reference

Base URL: `http://localhost:8080`

All endpoints return JSON. All endpoints **except** `POST /api/auth/register` and `POST /api/auth/login` require a Bearer token:

```
Authorization: Bearer <JWT>
```

## Table of contents

1. [Authentication](#authentication)
2. [Categories](#categories)
3. [Questions](#questions)
4. [Imports](#imports)
5. [Exams](#exams)
6. [Error format](#error-format)
7. [HTTP status codes used](#http-status-codes-used)
8. [End-to-end curl example](#end-to-end-curl-example)

---

## Authentication

### `POST /api/auth/register`

**Auth:** none

**Request:**
```json
{ "username": "fiecl", "email": "me@example.com", "password": "test1234" }
```

**Response `200 OK`:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresInMs": 86400000,
  "username": "fiecl"
}
```

**Errors:** `409 Conflict` if username or email already in use.

### `POST /api/auth/login`

**Auth:** none

**Request:**
```json
{ "username": "fiecl", "password": "test1234" }
```

**Response `200 OK`:** same shape as register.

**Errors:** `401 Unauthorized` on bad credentials.

---

## Categories

### `GET /api/categories`

List all categories with current question counts and timer setting.

**Response `200 OK`:**
```json
[
  {
    "id": 1,
    "name": "Spring Boot Basics",
    "description": null,
    "timeLimitMinutes": null,
    "questionCount": 4
  },
  {
    "id": 2,
    "name": "AWS Solutions Architect",
    "description": null,
    "timeLimitMinutes": 30,
    "questionCount": 10
  }
]
```

`timeLimitMinutes` is `null` when no timer is set; otherwise a positive integer (minutes).

### `GET /api/categories/{id}`

Get a single category.

**Response `200 OK`:** single `Category` object (same shape as list entries).

**Errors:** `404 Not Found`.

### `GET /api/categories/{id}/questions`

List **all** questions in a category with full admin view (correct answers, is_correct flags, image URLs, hint, points, scoring mode, matching pairs).

**Response `200 OK`:** array of `QuestionDetail` objects (see Questions section below for shape).

### `GET /api/categories/{id}/export`

Download the whole category as an **import-compatible JSON file**. Re-POSTing the body to `/api/import/questions` recreates the category identically.

**Response `200 OK`:**
- `Content-Type: application/json`
- `Content-Disposition: attachment; filename="<slugified-category-name>.json"`
- Body shape matches `POST /api/import/questions` exactly (see [Imports](#imports)). Fields that would default on re-import (`points: 1`, type-default `scoringMode`, `null` hint/imageUrl) are omitted for tidiness.

### `PUT /api/categories/{id}`

Rename / update description / set or clear the timer.

**Request:**
```json
{
  "name": "Spring Boot Essentials",
  "description": "Beginner to intermediate.",
  "timeLimitMinutes": 20
}
```

- `timeLimitMinutes` is optional; `null` or omitted clears the timer. Must be `>= 1` when set.

**Response `200 OK`:** updated `Category`.

**Errors:** `404 Not Found`, `409 Conflict` (name collision).

### `DELETE /api/categories/{id}`

Delete category. Cascades to its questions and sessions scoped to it.

**Response:** `204 No Content`.

**Errors:** `404`, `409` (a question has been answered in a past exam — delete the session first; message: `"Can't delete this: it's referenced by past exam history. Delete the relevant exam sessions first."`).

---

## Questions

### Shared shapes

**`QuestionDetail`** — admin/management view:
```jsonc
{
  "id": 7,
  "categoryId": 1,
  "categoryName": "Spring Boot Basics",
  "type": "MULTIPLE_CHOICE",             // IDENTIFICATION / MULTIPLE_CHOICE / TRUE_FALSE / ENUMERATION / MULTI_SELECT / MATCHING
  "text": "Which annotation ...",
  "explanation": "@RestController combines ...",
  "imageUrl": "https://.../image.png",   // optional, nullable
  "hint": "Starts with S",                // optional, nullable
  "points": 2.0,                           // decimal, default 1
  "scoringMode": "BINARY",                 // BINARY | PARTIAL | RIGHT_MINUS_WRONG
  "correctAnswerText": null,               // canonical display answer; null for MC/MULTI_SELECT/ENUMERATION/MATCHING
  "acceptedAnswers": [],                   // populated for ID (spellings), ENUMERATION (items), TRUE_FALSE (one row)
  "choices": [                              // populated for MC/MULTI_SELECT
    { "id": 25, "text": "@Controller",    "correct": false, "displayOrder": 0, "imageUrl": null },
    { "id": 26, "text": "@RestController","correct": true,  "displayOrder": 1, "imageUrl": null }
  ],
  "matchPairs": [                           // populated for MATCHING
    { "id": 100, "leftText": "@Entity", "rightText": "JPA table", "displayOrder": 0 }
  ]
}
```

### `GET /api/questions/{id}`

**Response `200 OK`:** `QuestionDetail`.

### `POST /api/questions`

Create a single question.

Common fields for every type: `categoryId` (required), `type` (required), `text` (required), plus optional `explanation`, `imageUrl`, `hint`, `points` (default 1), `scoringMode` (default per-type).

**Requests by type:**

```json
// MULTIPLE_CHOICE (exactly 1 correct)
{
  "categoryId": 1,
  "type": "MULTIPLE_CHOICE",
  "text": "Which port does Spring Boot default to?",
  "explanation": "Can be changed with server.port.",
  "imageUrl": null,
  "points": 1,
  "choices": [
    { "text": "80",   "correct": false },
    { "text": "8080", "correct": true },
    { "text": "3000", "correct": false }
  ]
}
```

```json
// IDENTIFICATION — answer is an array of accepted spellings (first is canonical display)
{
  "categoryId": 1,
  "type": "IDENTIFICATION",
  "text": "Which AWS service is a managed relational database?",
  "hint": "Starts with R",
  "answer": ["RDS", "Amazon RDS", "Relational Database Service"]
}
```

```json
// TRUE_FALSE — answer is a one-element array containing "true" or "false"
{
  "categoryId": 1,
  "type": "TRUE_FALSE",
  "text": "Spring Boot defaults to port 8080.",
  "answer": ["true"]
}
```

```json
// ENUMERATION — expected items; scoringMode defaults to PARTIAL
{
  "categoryId": 1,
  "type": "ENUMERATION",
  "text": "Name the four pillars of OOP.",
  "points": 4,
  "scoringMode": "PARTIAL",
  "items": ["Encapsulation", "Inheritance", "Polymorphism", "Abstraction"]
}
```

```json
// MULTI_SELECT — one or more "correct": true choices
{
  "categoryId": 1,
  "type": "MULTI_SELECT",
  "text": "Which of these are AWS compute services?",
  "scoringMode": "RIGHT_MINUS_WRONG",
  "choices": [
    { "text": "EC2",     "correct": true },
    { "text": "Lambda",  "correct": true },
    { "text": "S3",      "correct": false },
    { "text": "Fargate", "correct": true }
  ]
}
```

```json
// MATCHING — pairs of left/right items; scoringMode defaults to PARTIAL
{
  "categoryId": 1,
  "type": "MATCHING",
  "text": "Match each annotation to its primary role.",
  "pairs": [
    { "left": "@Entity",        "right": "JPA table mapping" },
    { "left": "@RestController","right": "REST endpoint class" },
    { "left": "@Autowired",     "right": "Dependency injection" }
  ]
}
```

**Response `201 Created`:** `QuestionDetail`.

**Errors `400 Bad Request`:**
- MULTIPLE_CHOICE: < 2 choices, or not exactly 1 correct
- MULTI_SELECT: < 2 choices, or 0 correct
- IDENTIFICATION: missing/blank `answer`
- TRUE_FALSE: missing/blank `answer`, or not `"true"`/`"false"`
- ENUMERATION: < 2 items
- MATCHING: < 2 pairs, or missing `left`/`right`

### `PUT /api/questions/{id}`

Update an existing question's text / explanation / image / hint / points / scoringMode / answer-or-choices-or-pairs.

**Note:** `type` is **immutable**. Delete and recreate for a type change.

Shape matches `POST` but without `categoryId` and `type`. All existing accepted_answers, choices, and match_pairs are replaced.

**Response `200 OK`:** updated `QuestionDetail`.

### `DELETE /api/questions/{id}`

**Response:** `204 No Content`.
**Errors:** `404`, `409` (answered in past exam).

---

## Imports

### `POST /api/import/questions`

Batch upload a category's worth of questions (mixed types allowed). Creates the category if missing. Repeated uploads **append**.

**Request shape:**
```json
{
  "category": "Your Category Name",
  "timeLimitMinutes": 20,
  "questions": [
    { "type": "MULTIPLE_CHOICE", "text": "...", "choices": [...] },
    { "type": "IDENTIFICATION",  "text": "...", "answer": ["...", "..."] },
    { "type": "TRUE_FALSE",      "text": "...", "answer": ["true"] },
    { "type": "ENUMERATION",     "text": "...", "items": ["..."] },
    { "type": "MULTI_SELECT",    "text": "...", "choices": [...] },
    { "type": "MATCHING",        "text": "...", "pairs": [...] }
  ]
}
```

**Optional category-level field:**
- `timeLimitMinutes` — integer `>= 1`; sets the per-category timer. Omit for no timer. If the category already exists, this overwrites its current timer value.

**Optional per-question fields:**
- `explanation` — shown after answering
- `imageUrl` — URL of an image to display with the question
- `hint` — shown with the question prompt
- `points` — decimal >= 0.01; default 1
- `scoringMode` — `BINARY` | `PARTIAL` | `RIGHT_MINUS_WRONG`; default `PARTIAL` for ENUMERATION / MATCHING, `BINARY` for everything else

**Optional per-choice field (MC / MULTI_SELECT):**
- `imageUrl`

See `samples/README.md` and the `samples/*.json` files for complete examples.

**Response `200 OK`:**
```json
{ "imported": 10, "category": "Your Category Name" }
```

**Errors `400 Bad Request`:** same per-type validation as `POST /api/questions`. Whole batch rolls back atomically.

---

## Exams

### `POST /api/exams/start`

Start a new exam. Returns the full set of questions in random order (choices / match pools also shuffled).

**Request:**
```json
{ "categoryId": 1, "mode": "PRACTICE", "questionLimit": 10 }
```

Modes: `PRACTICE` (no persistence) or `ACTUAL` (creates a session row; starts the category's timer if any).

**`questionLimit` is optional.** Omit it to get **all** questions in the category. Choices on MC/MULTI_SELECT are shuffled per question.

**Response `200 OK`:**
```json
{
  "sessionId": null,                 // null in PRACTICE; number in ACTUAL
  "mode": "PRACTICE",
  "categoryId": 1,
  "categoryName": "Spring Boot Basics",
  "startedAt": "2026-12-17T03:00:00Z",
  "completedAt": null,
  "expiresAt": "2026-12-17T03:20:00Z",  // null when the category has no timer
  "timeLimitMinutes": 20,                // null when the category has no timer
  "timeExpired": false,
  "totalQuestions": 10,
  "correctCount": 0,
  "pointsEarned": 0.0,
  "pointsPossible": 18.5,
  "questions": [
    {
      "id": 7,
      "type": "MULTIPLE_CHOICE",
      "text": "...",
      "imageUrl": null,
      "hint": null,
      "points": 1.0,
      "expectedCount": null,
      "choices": [
        { "id": 25, "text": "@Controller",     "imageUrl": null },
        { "id": 26, "text": "@RestController", "imageUrl": null }
      ],
      "leftItems": null,
      "rightItems": null
    },
    {
      "id": 9,
      "type": "IDENTIFICATION",
      "text": "...",
      "imageUrl": null,
      "hint": "Starts with S",
      "points": 1.0,
      "expectedCount": null,
      "choices": [],
      "leftItems": null,
      "rightItems": null
    },
    {
      "id": 12,
      "type": "ENUMERATION",
      "text": "Name the four pillars of OOP",
      "imageUrl": null,
      "hint": null,
      "points": 4.0,
      "expectedCount": 4,
      "choices": [],
      "leftItems": null,
      "rightItems": null
    },
    {
      "id": 18,
      "type": "MATCHING",
      "text": "Match each annotation to its role",
      "points": 3.0,
      "expectedCount": null,
      "choices": [],
      "leftItems":  [ { "id": 101, "text": "@Entity" }, ... ],
      "rightItems": [ { "id": 103, "text": "DI" }, ... ]
    }
  ]
}
```

Notes:
- `choices` never include `is_correct` or `correct` — the client can't peek at the answer.
- `expectedCount` is populated for ENUMERATION only.
- `leftItems` + `rightItems` are populated for MATCHING only. Each shuffled independently. Pair correctness is matched by `id` on submit.
- `expiresAt` fires the countdown on the frontend. When the server receives a submit more than 3 seconds past `expiresAt`, the session is auto-completed and the request returns `409`.

**Errors:** `400 Bad Request` if the category has no questions.

### `POST /api/exams/answer`

Submit an answer; get feedback. Which fields you send depends on the question's type.

**Requests by type:**

```json
// MULTIPLE_CHOICE
{ "sessionId": 42, "questionId": 7, "choiceId": 26 }

// IDENTIFICATION
{ "sessionId": 42, "questionId": 9, "textAnswer": "8080" }

// TRUE_FALSE
{ "sessionId": 42, "questionId": 10, "textAnswer": "true" }

// ENUMERATION
{ "sessionId": 42, "questionId": 12, "textAnswers": ["Encapsulation", "Inheritance", "Polymorphism", "Abstraction"] }

// MULTI_SELECT
{ "sessionId": 42, "questionId": 14, "choiceIds": [25, 27, 28] }

// MATCHING
{ "sessionId": 42, "questionId": 18, "matchPairs": [
    { "leftId": 101, "rightId": 103 },
    { "leftId": 102, "rightId": 104 }
] }
```

Use `"sessionId": null` for `PRACTICE` mode.

**Response `200 OK`:**
```json
{
  "questionId": 7,
  "correct": true,
  "pointsEarned": 2.0,
  "pointsPossible": 2.0,
  "correctAnswer": "@RestController",
  "explanation": "...",
  "correctChoiceIds": [26],            // MC / MULTI_SELECT only
  "expectedItems": null,                // ENUMERATION only
  "correctItems":  null,                // ENUMERATION only
  "missedItems":   null,                // ENUMERATION only
  "extraItems":    null,                // ENUMERATION only
  "correctPairs": null                  // MATCHING only; array of {leftText, rightText}
}
```

Fields:
- `correct` — true iff fully correct (all right, nothing wrong). Can be `false` with `pointsEarned > 0` under PARTIAL / RIGHT_MINUS_WRONG scoring.
- `pointsEarned` / `pointsPossible` — rounded to 2 decimal places.
- For ENUMERATION the four `*Items` lists are populated — `correctItems` are the ones you listed that matched, `missedItems` are expected items you didn't list, `extraItems` are items you listed that weren't expected.
- For MATCHING `correctPairs` contains the authoritative `{leftText, rightText}` pairs in display order.

**Errors:**
- `400` — payload missing the required field for this type (e.g. `choiceId` for MC)
- `403` — session doesn't belong to the authenticated user
- `404` — question or session not found
- `409` — session already completed, or server-side time expired (message explains which)

### `POST /api/exams/{sessionId}/complete`

Mark an actual-mode session complete (sets `completed_at`, flips `time_expired` if applicable, returns final score). Idempotent — calling it again is a no-op.

**Response `200 OK`:** the finished `ExamSession` summary (same shape as the entries in `/history`).

**Errors:** `404`, `403` (not your session).

### `GET /api/exams/history`

List your past **actual-mode** sessions, newest first.

**Response `200 OK`:** array of session-summary objects:
```json
[
  {
    "sessionId": 42,
    "mode": "ACTUAL",
    "categoryId": 1,
    "categoryName": "Spring Boot Basics",
    "startedAt": "...",
    "completedAt": "...",
    "expiresAt": "...",
    "timeLimitMinutes": 20,
    "timeExpired": false,
    "totalQuestions": 10,
    "correctCount": 7,
    "pointsEarned": 14.5,
    "pointsPossible": 18.0,
    "questions": []
  }
]
```

### `GET /api/exams/sessions/{sessionId}`

Full detail of a past session: metadata + every answered question with your answer vs the correct one.

**Response `200 OK`:**
```json
{
  "sessionId": 42,
  "mode": "ACTUAL",
  "categoryId": 1,
  "categoryName": "Spring Boot Basics",
  "startedAt": "...",
  "completedAt": "...",
  "expiresAt": "...",
  "timeLimitMinutes": 20,
  "timeExpired": false,
  "totalQuestions": 10,
  "correctCount": 7,
  "pointsEarned": 14.5,
  "pointsPossible": 18.0,
  "answers": [
    {
      "questionId": 7,
      "type": "MULTIPLE_CHOICE",
      "questionText": "...",
      "imageUrl": null,
      "hint": null,
      "userAnswer": "@RestController",
      "correctAnswer": "@RestController",
      "acceptedAnswers": [],
      "choices": [
        { "id": 25, "text": "@Controller",     "correct": false, "displayOrder": 0, "imageUrl": null },
        { "id": 26, "text": "@RestController", "correct": true,  "displayOrder": 1, "imageUrl": null }
      ],
      "matchPairs": [],
      "correct": true,
      "pointsEarned": 2.0,
      "pointsPossible": 2.0,
      "explanation": "...",
      "answeredAt": "..."
    }
  ]
}
```

**Errors:** `404`, `403` (not your session).

### `DELETE /api/exams/{sessionId}`

Delete a past session from your history (cascades to its answers).

**Response:** `204 No Content`.
**Errors:** `404`, `403`.

---

## Error format

All error responses carry a consistent JSON body with a single `message` field, courtesy of `GlobalExceptionHandler`:

```json
{ "message": "Can't delete this: it's referenced by past exam history. Delete the relevant exam sessions first." }
```

Validation errors (`400 Bad Request`) on body shape still come from Spring Boot's default format:

```json
{
  "timestamp": "2026-12-17T03:00:00.000+00:00",
  "status": 400,
  "error": "Bad Request",
  "message": "IDENTIFICATION requires at least one answer",
  "path": "/api/questions"
}
```

The frontend reads `error.error.message` in both cases.

---

## HTTP status codes used

| Code | Where |
|---|---|
| `200 OK` | Standard success |
| `201 Created` | `POST /api/questions` |
| `204 No Content` | All DELETE endpoints |
| `400 Bad Request` | Validation failure |
| `401 Unauthorized` | Missing / invalid / expired JWT, or bad login credentials. The frontend logs the user out on 401. |
| `403 Forbidden` | Authenticated user touching another user's session, or any action-level denial. The frontend does **not** log out on 403 — it surfaces the message so you see what's wrong. |
| `404 Not Found` | Lookup by ID missed |
| `409 Conflict` | Duplicate category / username / email, delete-blocked-by-FK, session already complete, or time expired |

---

## End-to-end curl example

```bash
# 1. Register
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"fiecl","email":"me@example.com","password":"test1234"}' \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

# 2. Import a question bank (optionally with a timer)
curl -s -X POST http://localhost:8080/api/import/questions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d @samples/14-with-timer.json

# 3. List categories (shows timeLimitMinutes)
curl -s http://localhost:8080/api/categories -H "Authorization: Bearer $TOKEN"

# 4. Export category id=1 as JSON
curl -s -o my-category.json \
  http://localhost:8080/api/categories/1/export \
  -H "Authorization: Bearer $TOKEN"

# 5. Add one True/False question to category id=1 (2 pts)
curl -s -X POST http://localhost:8080/api/questions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "categoryId": 1,
    "type": "TRUE_FALSE",
    "text": "AWS Lambda runs serverless code.",
    "explanation": "Yes — event-driven, no servers to manage.",
    "points": 2,
    "answer": ["true"]
  }'

# 6. Start an actual exam with 5 questions (timer begins now if the category has one)
curl -s -X POST http://localhost:8080/api/exams/start \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"categoryId":1,"mode":"ACTUAL","questionLimit":5}'
```

---

## Additional endpoints

A quick reference to the newer endpoints added after the initial API doc. Each requires `Authorization: Bearer <token>` unless noted.

### Categories

- `POST /api/categories` — Create a new category. Body: `{ name, description?, timeLimitMinutes?, favorite?, examDate?, parentId? }`. 409 on duplicate name.
- `POST /api/categories/{id}/duplicate` — Deep-clone a category with its questions. Returns the new `CategoryDto`.
- `PUT /api/categories/{id}/favorite` — Toggle a category's pin-to-top flag. Body: `{ favorite: boolean }`.
- `GET /api/categories/favorites/count` — Returns `{ count: <total ⭐ questions across all categories> }`.
- `GET /api/categories/mistake-summary` — Per-category aggregate: `[{ categoryId, totalAnswered, totalWrong }, ...]`.
- `GET /api/categories/{id}/mistake-stats` — Per-question stats in a category: `[{ questionId, timesAnswered, timesWrong, timesFullyCorrect }, ...]`.
- `GET /api/categories/{id}/question-analytics` — Richer per-question analytics (includes question metadata + last-answered timestamp).
- `GET /api/categories/{id}/most-wronged?limit=20` — List of question IDs ordered by miss-rate DESC in that category.

### Questions

- `GET /api/questions/most-wronged?limit=20` — Cross-category list of question IDs ordered by miss-rate DESC.

### Uploads

- `POST /api/uploads/image` — Multipart file upload. `file` field. Returns `{ url: "/uploads/<uuid>.<ext>" }`. 8 MB cap, image/* content-types only.
- `GET /uploads/**` — Static-file serving (public, no auth). The `<img>` tag hits this.

### Reports

- `POST /api/reports/questions/{questionId}` — Submit a question report. Body: `{ reason: "TYPO" | "WRONG_ANSWER" | "UNCLEAR" | "OUTDATED" | "OTHER", details?: string }`.
- `GET /api/reports/open` — List all unresolved reports.
- `GET /api/reports/category/{categoryId}/question-ids` — Set of question IDs that have open reports in a category.
- `POST /api/reports/{reportId}/resolve` — Mark a report resolved. Returns 204.

### Imports

- `POST /api/import/csv` — Bulk-import questions from CSV. Body: `{ categoryId, csv }`. Returns `{ rowsRead, questionsCreated, errors: string[] }`.

### Streak

- `GET /api/streak` — Current streak summary: `{ currentStreak, longestStreak, totalDays, studiedToday }`.
- `GET /api/streak/study-time` — Minutes studied per day summary.
- `POST /api/streak/study-time` — Record minutes studied. Body: `{ minutes: int }`.
- `GET /api/streak/heatmap?days=180` — Daily minutes for the last N days: `[{ date: "YYYY-MM-DD", minutes: int }, ...]`.

### QuickFire Analytics

- `GET /api/quickfire/sessions/category/{id}` — Last 25 QuickFire rounds in a category: `[{ sessionId, startedAt, completedAt, totalQuestions, correctCount, accuracy }, ...]`.
- `GET /api/quickfire/question-stats/category/{id}` — Per-question wrong-rate within QuickFire sessions only: `[{ questionId, questionText, correctAnswerText, totalAttempts, wrongCount, wrongRate }, ...]`. Sorted worst-first; never-attempted questions at the bottom.

Session details drill via the regular session-detail endpoint: `GET /api/exams/sessions/{sessionId}`. QuickFire sessions have `mode = QUICKFIRE` which clients can use to filter or tag them.

### Leeches, heatmap, trends, interleaved

- `GET /api/leeches?limit=20` — Questions the user keeps getting wrong. Primary filter: ≥3 attempts with <40% accuracy OR ≥3 consecutive wrong. Returns a list of `LeechDto { questionId, categoryId, categoryName, questionText, type, difficulty, timesAnswered, timesWrong, accuracy, consecutiveWrong }` sorted most-struggling-first.
- `GET /api/activity/heatmap?days=182` — Daily activity counts over the last N days (7-400, default 182). Returns a dense `HeatmapCellDto[] { date (YYYY-MM-DD), count }` — one entry per day including zeros.
- `GET /api/trends/accuracy?days=84` — Weekly bucketed accuracy per category over the last N days (14-365, default 84). Returns `TrendSeriesDto[] { categoryId, categoryName, points: TrendPointDto[] { bucketStart, answered, correct, accuracy } }`.

### Interleaved exam start

- `POST /api/exam/start` — The existing start endpoint accepts a new shape: `{ mode: "INTERLEAVED", categoryIds: [1,2,3], questionLimit?: 20 }` to pull a shuffled set of questions drawn from the chosen category set. Session persists with the first question's category as its primary.
- `POST /api/exam/start` — Also accepts `{ mode: "LEECH_REVIEW", questionIds: [...] }` — frontend sources these from `/api/leeches`.

### Global question search

- `GET /api/search/questions?q=<text>&limit=25` — Search questions across every category by text. Case-insensitive LIKE match against question text + correct answer. Returns up to 25 results sorted by most-recently-updated.

### Achievements

- `GET /api/achievements` — User's earned badges sorted newest-first.
- `GET /api/achievements/catalog` — Full badge catalog with earned/locked state for the current user.

### Study plan

- `GET /api/study-plan/category/{id}` — Generates a daily study plan for a category. Returns `{ totalQuestions, neverAnswered, daysToExam, questionsPerDay, recommendation }`.

### Category mastery

- `GET /api/mastery` — Rolling 90-day accuracy per category. Returns a list of `{ categoryId, categoryName, totalAnswers, correctAnswers, accuracy, level }` where `level` is one of `NEW | STRUGGLING | LEARNING | PROFICIENT | MASTERED`.

### Weekly goal

- `GET /api/goal/weekly` — `{ weeklyGoal, answeredThisWeek, pctComplete }` — rolling 7-day window.
- `PUT /api/goal/weekly` — Body `{ goal: int }` (1-2000). Returns updated summary.

### Daily goal

- `GET /api/goal/today` — Daily question goal summary: `{ dailyGoal, answeredToday, pctComplete }`.
- `PUT /api/goal` — Body: `{ goal: int }`. Sets a new daily goal (1-500). Returns the updated summary.

### Question Bank Health

- `GET /api/bank-health` — Aggregate view of your question bank: counts by difficulty, images, never-attempted, and lists of gap categories (without HARD questions, empty).

### Daily review pick

- `GET /api/daily-pick?limit=10` — Curated playlist IDs mixing longest-not-seen, lowest-accuracy, never-answered, and recently-created.

### Timed drill

- `POST /api/drill/scores` — Save a drill run. Body: `{ correctCount, totalAnswered, durationSeconds }`.
- `GET /api/drill/scores/best` — Top 5 drill runs for the user.

### Spaced Repetition (SRS)

- `GET /api/srs/due/category/{id}` — Question IDs due for review in a specific category, ordered by most overdue first.
- `GET /api/srs/due/all` — Due question IDs across every SRS-enabled category the user has.
- `GET /api/srs/due-counts` — Map of `categoryId → dueCount` for every SRS-enabled category with at least one due question.

SRS is opt-in per category via `categories.srs_enabled` (settable via `PUT /api/categories/{id}` with `srsEnabled: true`). When enabled, answering a question in that category automatically runs SM-2 against the (user, question) pair — no separate "review" endpoint is needed.

### Geography

- `POST /api/geography/scores` — Record a Geography Challenge round. Body: `{ mode, region, viewMode, correctCount, totalCount, durationSeconds }`.
- `GET /api/geography/scores/recent` — Last 25 rounds for the user.
- `GET /api/geography/scores/best?mode=NAME_THIS&region=WORLD` — Top 5 rounds for a (mode, region) combination.

### Start-exam with explicit question IDs

The existing `POST /api/exams/start` endpoint accepts a `questionIds: Long[]` field. When provided, it bypasses the normal category/limit/favorites logic and starts a session with exactly those questions in the given order. Used by:
- "Retake missed" from history
- "Retry wrong" at end of session
- "🔥 Retry most-wronged" (per category and cross-category)

