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

---

## Authentication

### `POST /api/auth/register`

Creates a new account and returns a token.

**Auth:** none

**Request:**
```json
{
  "username": "fiecl",
  "email": "me@example.com",
  "password": "test1234"
}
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

```bash
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"fiecl","email":"me@example.com","password":"test1234"}'
```

### `POST /api/auth/login`

Authenticates and returns a fresh token.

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

List all categories with their current question count.

**Response `200 OK`:**
```json
[
  { "id": 1, "name": "Spring Boot Basics", "description": null, "questionCount": 4 },
  { "id": 2, "name": "AWS Solutions Architect", "description": null, "questionCount": 10 }
]
```

```bash
curl http://localhost:8080/api/categories -H "Authorization: Bearer $TOKEN"
```

### `GET /api/categories/{id}`

Get a single category.

**Response `200 OK`:** single `Category` object.

**Errors:** `404 Not Found`.

### `GET /api/categories/{id}/questions`

List **all** questions in a category, with correct answers and choice flags included. For the Manage page.

**Response `200 OK`:**
```json
[
  {
    "id": 7,
    "categoryId": 1,
    "categoryName": "Spring Boot Basics",
    "type": "MULTIPLE_CHOICE",
    "text": "Which annotation marks a class as a REST controller?",
    "explanation": "@RestController combines @Controller + @ResponseBody.",
    "correctAnswerText": null,
    "choices": [
      { "id": 25, "text": "@Controller",    "correct": false, "displayOrder": 0 },
      { "id": 26, "text": "@RestController","correct": true,  "displayOrder": 1 }
    ]
  },
  {
    "id": 9,
    "categoryId": 1,
    "categoryName": "Spring Boot Basics",
    "type": "IDENTIFICATION",
    "text": "What is the default Spring Boot web port?",
    "explanation": "Spring Boot binds to 8080 by default.",
    "correctAnswerText": "8080",
    "choices": []
  }
]
```

### `PUT /api/categories/{id}`

Rename a category or update its description.

**Request:**
```json
{ "name": "Spring Boot Essentials", "description": "Beginner to intermediate." }
```

**Response `200 OK`:** updated `Category`.

**Errors:**
- `404 Not Found` — no such category.
- `409 Conflict` — another category already has that name.

### `DELETE /api/categories/{id}`

Delete a category. Cascades to its questions and any exam sessions scoped to it.

**Response:** `204 No Content`.

**Errors:**
- `404 Not Found`.
- `409 Conflict` — one of its questions has been answered in a past exam. (Fix: delete that exam's history row first, then retry.)

---

## Questions

### `GET /api/questions/{id}`

Get a single question with its correct answer and choices (admin view).

**Response `200 OK`:** `QuestionDetail` (same shape as entries from `/api/categories/{id}/questions`).

### `POST /api/questions`

Create a single question.

**Request (multiple-choice):**
```json
{
  "categoryId": 1,
  "type": "MULTIPLE_CHOICE",
  "text": "Which port does Spring Boot default to?",
  "explanation": "Can be changed with server.port.",
  "choices": [
    { "text": "80",   "correct": false },
    { "text": "8080", "correct": true },
    { "text": "3000", "correct": false }
  ]
}
```

**Request (identification):**
```json
{
  "categoryId": 1,
  "type": "IDENTIFICATION",
  "text": "What build tool uses pom.xml?",
  "explanation": "POM = Project Object Model.",
  "answer": "Maven"
}
```

**Response `201 Created`:** created `QuestionDetail`.

**Errors `400 Bad Request`:**
- Multiple-choice with < 2 choices
- Multiple-choice without exactly 1 correct
- Identification without an `answer`

### `PUT /api/questions/{id}`

Update an existing question's text / explanation / answer / choices.

**Note:** The question `type` **cannot** be changed. Delete and recreate if you need a different type.

**Request (multiple-choice):**
```json
{
  "text": "Updated question text",
  "explanation": "Updated explanation",
  "choices": [
    { "text": "A", "correct": false },
    { "text": "B", "correct": true  }
  ]
}
```

**Request (identification):**
```json
{
  "text": "Updated question text",
  "explanation": "Updated explanation",
  "answer": "new answer"
}
```

**Response `200 OK`:** updated `QuestionDetail`.

**Behavior:** for multiple-choice, all existing choices are **replaced** by the new list. For identification, the new `answer` overwrites the old one.

### `DELETE /api/questions/{id}`

Delete a question and its choices.

**Response:** `204 No Content`.

**Errors:**
- `404 Not Found`.
- `409 Conflict` — the question has been answered in past exams. (Fix: delete those sessions first.)

---

## Imports

### `POST /api/import/questions`

Batch upload a category's worth of questions. Creates the category if missing. Repeated uploads **append**.

**Request:** see [`samples/`](samples/) folder for examples.

```json
{
  "category": "Spring Boot Basics",
  "questions": [
    {
      "type": "MULTIPLE_CHOICE",
      "text": "...",
      "explanation": "...",
      "choices": [
        {"text":"A","correct":false},
        {"text":"B","correct":true}
      ]
    },
    {
      "type": "IDENTIFICATION",
      "text": "...",
      "explanation": "...",
      "answer": "..."
    }
  ]
}
```

**Response `200 OK`:**
```json
{ "imported": 4, "category": "Spring Boot Basics" }
```

**Errors `400 Bad Request`:** validation failure (same rules as `POST /api/questions`). The whole batch rolls back atomically.

---

## Exams

### `POST /api/exams/start`

Start a new exam. Pulls `questionLimit` random questions from the category.

**Request:**
```json
{ "categoryId": 1, "mode": "PRACTICE", "questionLimit": 10 }
```

Modes: `PRACTICE` (no persistence) or `ACTUAL` (creates a session row).

**Response `200 OK`:**
```json
{
  "sessionId": null,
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
      "text": "...",
      "choices": [{ "id": 25, "text": "..." }, { "id": 26, "text": "..." }]
    }
  ]
}
```

Note: `choices` here do NOT include `correct` — this is the student-facing shape. `sessionId` is `null` for `PRACTICE`, a number for `ACTUAL`.

**Errors `400 Bad Request`:** category has no questions.

### `POST /api/exams/answer`

Submit an answer for a question. Returns immediate feedback.

**Request (multiple-choice):**
```json
{ "sessionId": 42, "questionId": 7, "choiceId": 26 }
```

**Request (identification):**
```json
{ "sessionId": 42, "questionId": 9, "textAnswer": "8080" }
```

For `PRACTICE` mode, pass `"sessionId": null`.

**Response `200 OK`:**
```json
{
  "questionId": 7,
  "correct": true,
  "correctAnswer": "@RestController",
  "explanation": "@RestController combines @Controller + @ResponseBody."
}
```

The `correctAnswer` and `explanation` are included **whether or not** you were right — this is intentional, so practice teaches you.

### `POST /api/exams/{sessionId}/complete`

Mark an actual-mode session complete (sets `completed_at`, returns final score).

**Response `200 OK`:** the finished `ExamSession` (with `questions: []`).

**Errors:**
- `404 Not Found`.
- `403 Forbidden` if the session belongs to someone else.

### `GET /api/exams/history`

List your past **actual-mode** exam sessions, newest first.

**Response `200 OK`:** array of `ExamSession` objects (with `questions: []`).

### `DELETE /api/exams/{sessionId}`

Delete an exam session from your history. Also cascades to its answers.

**Response:** `204 No Content`.

**Errors:**
- `404 Not Found`.
- `403 Forbidden` if the session isn't yours.

---

## Error format

Spring Boot's default error shape:

```json
{
  "timestamp": "2026-12-06T07:40:00.000+00:00",
  "status": 400,
  "error": "Bad Request",
  "message": "IDENTIFICATION questions require a non-blank 'answer'",
  "path": "/api/questions"
}
```

---

## HTTP status codes used

| Code | Where you'll see it |
|---|---|
| `200 OK` | Standard success. |
| `201 Created` | `POST /api/questions`. |
| `204 No Content` | All DELETE endpoints. |
| `400 Bad Request` | Validation failure. |
| `401 Unauthorized` | Missing / invalid / expired JWT, or bad login credentials. |
| `403 Forbidden` | Trying to touch another user's session. |
| `404 Not Found` | Lookup by ID missed. |
| `409 Conflict` | Duplicate category name, duplicate username/email, or delete-blocked-by-FK. |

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

# 4. Add one more question to category id=1
curl -s -X POST http://localhost:8080/api/questions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "categoryId": 1,
    "type": "IDENTIFICATION",
    "text": "What AWS service provides serverless functions?",
    "explanation": "Lambda runs code in response to events.",
    "answer": "Lambda"
  }'

# 5. Update a question (replace with your actual id)
curl -s -X PUT http://localhost:8080/api/questions/11 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Which AWS service runs serverless functions?",
    "explanation": "Lambda — event-driven, no servers to manage.",
    "answer": "AWS Lambda"
  }'

# 6. Delete a question
curl -X DELETE http://localhost:8080/api/questions/11 \
  -H "Authorization: Bearer $TOKEN"

# 7. Start an actual exam
curl -s -X POST http://localhost:8080/api/exams/start \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"categoryId":1,"mode":"ACTUAL","questionLimit":5}'
```
