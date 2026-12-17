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

List all categories with current question counts.

**Response `200 OK`:**
```json
[
  { "id": 1, "name": "Spring Boot Basics", "description": null, "questionCount": 4 },
  { "id": 2, "name": "AWS Solutions Architect", "description": null, "questionCount": 10 }
]
```

### `GET /api/categories/{id}`

Get a single category.

**Response `200 OK`:** single `Category` object.

**Errors:** `404 Not Found`.

### `GET /api/categories/{id}/questions`

List **all** questions in a category with full admin view (correct answers, is_correct flags, image URLs).

**Response `200 OK`:** array of `QuestionDetail` objects (see Questions section below for shape).

### `PUT /api/categories/{id}`

Rename / update description.

**Request:**
```json
{ "name": "Spring Boot Essentials", "description": "Beginner to intermediate." }
```

**Response `200 OK`:** updated `Category`.

**Errors:** `404 Not Found`, `409 Conflict` (name collision).

### `DELETE /api/categories/{id}`

Delete category. Cascades to its questions and sessions scoped to it.

**Response:** `204 No Content`.

**Errors:** `404`, `409` (a question has been answered in a past exam — delete the session first).

---

## Questions

### Shared shapes

**`QuestionDetail`** — admin/management view:
```jsonc
{
  "id": 7,
  "categoryId": 1,
  "categoryName": "Spring Boot Basics",
  "type": "MULTIPLE_CHOICE",        // or IDENTIFICATION / TRUE_FALSE / ENUMERATION / MULTI_SELECT
  "text": "Which annotation ...",
  "explanation": "@RestController combines ...",
  "imageUrl": "https://.../image.png",   // optional, nullable
  "correctAnswerText": null,             // canonical display answer; null for MC/MULTI_SELECT/ENUMERATION
  "acceptedAnswers": [],                 // populated for ID (spellings), ENUMERATION (items), TRUE_FALSE (one row)
  "choices": [                            // populated for MC/MULTI_SELECT
    { "id": 25, "text": "@Controller",    "correct": false, "displayOrder": 0, "imageUrl": null },
    { "id": 26, "text": "@RestController","correct": true,  "displayOrder": 1, "imageUrl": null }
  ]
}
```

### `GET /api/questions/{id}`

**Response `200 OK`:** `QuestionDetail`.

### `POST /api/questions`

Create a single question.

**Requests by type:**

```json
// MULTIPLE_CHOICE (exactly 1 correct)
{
  "categoryId": 1,
  "type": "MULTIPLE_CHOICE",
  "text": "Which port does Spring Boot default to?",
  "explanation": "Can be changed with server.port.",
  "imageUrl": null,
  "choices": [
    { "text": "80",   "correct": false },
    { "text": "8080", "correct": true },
    { "text": "3000", "correct": false }
  ]
}
```

```json
// IDENTIFICATION — answer can be a string or array of accepted spellings
{
  "categoryId": 1,
  "type": "IDENTIFICATION",
  "text": "Which AWS service is a managed relational database?",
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
// ENUMERATION — expected items (user must list them all)
{
  "categoryId": 1,
  "type": "ENUMERATION",
  "text": "Name the four pillars of OOP.",
  "items": ["Encapsulation", "Inheritance", "Polymorphism", "Abstraction"]
}
```

```json
// MULTI_SELECT — one or more "correct": true choices
{
  "categoryId": 1,
  "type": "MULTI_SELECT",
  "text": "Which of these are AWS compute services?",
  "choices": [
    { "text": "EC2",    "correct": true },
    { "text": "Lambda", "correct": true },
    { "text": "S3",     "correct": false },
    { "text": "Fargate","correct": true }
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

### `PUT /api/questions/{id}`

Update an existing question's text / explanation / image / answer-or-choices.

**Note:** `type` is **immutable**. Delete and recreate for a type change.

Shape matches `POST` but without `categoryId` and `type`. All existing accepted_answers and choices are replaced.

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
  "questions": [
    { "type": "MULTIPLE_CHOICE", "text": "...", "choices": [...] },
    { "type": "IDENTIFICATION",  "text": "...", "answer": ["..."] },
    { "type": "TRUE_FALSE",      "text": "...", "answer": ["true"] },
    { "type": "ENUMERATION",     "text": "...", "items": ["..."] },
    { "type": "MULTI_SELECT",    "text": "...", "choices": [...] }
  ]
}
```

Each question supports optional `explanation` and optional `imageUrl`. Choices support optional `imageUrl`.

See `samples/README.md` and the `samples/*.json` files for complete examples.

**Response `200 OK`:**
```json
{ "imported": 10, "category": "Your Category Name" }
```

**Errors `400 Bad Request`:** same per-type validation as `POST /api/questions`. Whole batch rolls back atomically.

---

## Exams

### `POST /api/exams/start`

Start a new exam. Returns the full set of questions in random order.

**Request:**
```json
{ "categoryId": 1, "mode": "PRACTICE", "questionLimit": 10 }
```

Modes: `PRACTICE` (no persistence) or `ACTUAL` (creates a session row).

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
  "totalQuestions": 10,
  "correctCount": 0,
  "questions": [
    {
      "id": 7,
      "type": "MULTIPLE_CHOICE",
      "text": "...",
      "imageUrl": null,
      "choices": [
        { "id": 25, "text": "@Controller",    "imageUrl": null },
        { "id": 26, "text": "@RestController","imageUrl": null }
      ],
      "expectedCount": null
    },
    {
      "id": 9,
      "type": "IDENTIFICATION",
      "text": "...",
      "imageUrl": null,
      "choices": [],
      "expectedCount": null
    },
    {
      "id": 12,
      "type": "ENUMERATION",
      "text": "Name the four pillars of OOP",
      "imageUrl": null,
      "choices": [],
      "expectedCount": 4
    }
  ]
}
```

Note: `choices` never include `is_correct` or `correct` — the client can't peek at the answer. `expectedCount` is populated for ENUMERATION only.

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
```

Use `"sessionId": null` for `PRACTICE` mode.

**Response `200 OK`:**
```json
{
  "questionId": 7,
  "correct": true,
  "correctAnswer": "@RestController",
  "explanation": "...",
  "correctChoiceIds": [26],            // MC / MULTI_SELECT only
  "expectedItems": null,                // ENUMERATION only
  "correctItems":  null,                // ENUMERATION only
  "missedItems":   null,                // ENUMERATION only
  "extraItems":    null                 // ENUMERATION only
}
```

For ENUMERATION the four `*Items` fields are populated — `correctItems` are the ones you listed that matched, `missedItems` are expected items you didn't list, `extraItems` are items you listed that weren't expected.

### `POST /api/exams/{sessionId}/complete`

Mark an actual-mode session complete (sets `completed_at`, returns final score).

**Response `200 OK`:** the finished `ExamSession` summary.

**Errors:** `404`, `403` (not your session).

### `GET /api/exams/history`

List your past **actual-mode** sessions, newest first.

**Response `200 OK`:** array of `ExamSession` summary objects (no `questions`).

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
  "totalQuestions": 10,
  "correctCount": 7,
  "answers": [
    {
      "questionId": 7,
      "type": "MULTIPLE_CHOICE",
      "questionText": "...",
      "imageUrl": null,
      "userAnswer": "@RestController",
      "correctAnswer": "@RestController",
      "acceptedAnswers": [],
      "choices": [
        { "id": 25, "text": "@Controller",    "correct": false, "displayOrder": 0, "imageUrl": null },
        { "id": 26, "text": "@RestController","correct": true,  "displayOrder": 1, "imageUrl": null }
      ],
      "correct": true,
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

Spring Boot's default:

```json
{
  "timestamp": "2026-12-17T03:00:00.000+00:00",
  "status": 400,
  "error": "Bad Request",
  "message": "IDENTIFICATION requires at least one answer",
  "path": "/api/questions"
}
```

---

## HTTP status codes used

| Code | Where |
|---|---|
| `200 OK` | Standard success |
| `201 Created` | `POST /api/questions` |
| `204 No Content` | All DELETE endpoints |
| `400 Bad Request` | Validation failure |
| `401 Unauthorized` | Missing / invalid / expired JWT, or bad login credentials |
| `403 Forbidden` | Touching another user's session, or token rejected by the filter |
| `404 Not Found` | Lookup by ID missed |
| `409 Conflict` | Duplicate category / username / email, or delete-blocked-by-FK |

---

## End-to-end curl example

```bash
# 1. Register
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"fiecl","email":"me@example.com","password":"test1234"}' \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

# 2. Import a question bank
curl -s -X POST http://localhost:8080/api/import/questions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d @samples/01-aws-solutions-architect.json

# 3. List categories
curl -s http://localhost:8080/api/categories -H "Authorization: Bearer $TOKEN"

# 4. Add one True/False question to category id=1
curl -s -X POST http://localhost:8080/api/questions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "categoryId": 1,
    "type": "TRUE_FALSE",
    "text": "AWS Lambda runs serverless code.",
    "explanation": "Yes — event-driven, no servers to manage.",
    "answer": ["true"]
  }'

# 5. Start an actual exam with 5 questions
curl -s -X POST http://localhost:8080/api/exams/start \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"categoryId":1,"mode":"ACTUAL","questionLimit":5}'
```
