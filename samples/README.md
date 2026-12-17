# Sample Question Banks

Ready-to-import JSON files. Each file is one category you can upload independently.

## Files

| File | Type(s) demonstrated | Questions |
|---|---|---|
| `01-aws-solutions-architect.json` | ID + MC | 10 |
| `02-javascript-fundamentals.json` | ID + MC | 10 |
| `03-postgresql-basics.json` | ID + MC | 8 |
| `04-world-capitals.json` | ID + MC (identification-heavy) | 10 |
| `05-identification-only.json` | ID only | 6 |
| `06-multiple-choice-only.json` | MC only | 6 |
| `07-true-false.json` | **TRUE_FALSE** | 6 |
| `08-enumeration.json` | **ENUMERATION** | 5 |
| `09-multi-select.json` | **MULTI_SELECT** | 4 |
| `10-with-images.json` | **Image-attached** (ID / MC / T/F) | 4 |
| `11-matching.json` | **MATCHING** (drag-and-drop pairs) | 3 |
| `12-with-hints.json` | **Hints** on ID / ENUM questions | 5 |
| `13-with-points.json` | **Points + scoring modes** (BINARY, PARTIAL, RIGHT_MINUS_WRONG) | 6 |
| `14-with-timer.json` | **Per-category timer** (10-min actual exam) | 5 |
| `15-cloze.json` | **CLOZE** (fill-in-the-blank, multiple blanks) | 3 |
| `16-ordering.json` | **ORDERING** (put items in sequence) | 3 |

## How to import

### UI
1. `docker compose up` (or `npm start` in dev mode)
2. http://localhost:4200 → login → Import → upload a file or paste its contents

### curl
```bash
TOKEN="your-jwt"
for f in samples/*.json; do
  curl -s -X POST http://localhost:8080/api/import/questions \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d @"$f"
done
```

## Supported question types

### `IDENTIFICATION` — short free-text answer

```jsonc
{
  "type": "IDENTIFICATION",
  "text": "What is the default Spring Boot web port?",
  "explanation": "Can be changed with server.port.",
  "answer": "8080"
}
```

`answer` can also be an array of accepted spellings — any one matches:

```json
"answer": ["RDS", "Amazon RDS", "Relational Database Service"]
```

### `MULTIPLE_CHOICE` — one correct option among N

```jsonc
{
  "type": "MULTIPLE_CHOICE",
  "text": "Which annotation marks a class as a REST controller?",
  "choices": [
    { "text": "@Controller", "correct": false },
    { "text": "@RestController", "correct": true },
    { "text": "@Service", "correct": false }
  ]
}
```

Choices are **shuffled** on every exam start, so position isn't a cue.

### `TRUE_FALSE` — True or False

```jsonc
{
  "type": "TRUE_FALSE",
  "text": "Spring Boot defaults to port 8080.",
  "explanation": "Yes — Tomcat binds to 8080 unless overridden.",
  "answer": "true"
}
```

`answer` must be the string `"true"` or `"false"`.

### `ENUMERATION` — list N items (order doesn't matter)

```jsonc
{
  "type": "ENUMERATION",
  "text": "Name the four pillars of OOP.",
  "items": ["Encapsulation", "Inheritance", "Polymorphism", "Abstraction"]
}
```

User must list **all** `items` (any order). Case / whitespace / punctuation / accent insensitive. Feedback shows which items the user got, which were missed, and any that weren't expected.

### `MATCHING` — drag-and-drop pairs

```jsonc
{
  "type": "MATCHING",
  "text": "Match each technology to its purpose.",
  "pairs": [
    { "left": "Spring Boot",  "right": "REST API framework" },
    { "left": "Kubernetes",   "right": "Container orchestration" },
    { "left": "PostgreSQL",   "right": "Relational database" }
  ]
}
```

User sees two shuffled columns (left and right) and drags right items to match each left item. Needs ≥ 2 pairs. All pairs must be correct for the question to be marked right.

### Optional `hint` field (any type)

```jsonc
{
  "type": "IDENTIFICATION",
  "text": "What is the capital of France?",
  "hint": "_ _ _ _ _",
  "answer": "Paris"
}
```

Shown next to the question during the exam. Useful for letter patterns, word length cues, first-letter hints, etc.

### `MULTI_SELECT` — check all that apply

```jsonc
{
  "type": "MULTI_SELECT",
  "text": "Which of these are AWS compute services?",
  "choices": [
    { "text": "EC2", "correct": true },
    { "text": "Lambda", "correct": true },
    { "text": "S3", "correct": false },
    { "text": "Fargate", "correct": true }
  ]
}
```

User's set of selected choices must **exactly match** the set of correct choices. Partial credit not awarded (yet).

## Image support (any type)

Add `imageUrl` to the question, the choice, or both. Any public URL or `data:` URI:

```jsonc
{
  "type": "MULTIPLE_CHOICE",
  "text": "Which famous landmark is pictured?",
  "imageUrl": "https://upload.wikimedia.org/.../eiffel.jpg",
  "choices": [
    { "text": "Statue of Liberty", "correct": false },
    { "text": "Eiffel Tower", "correct": true,
      "imageUrl": "https://..../thumbnail.jpg" }
  ]
}
```

Image URLs must be reachable from the user's browser.

## Answer matching rules (shared by ID / TRUE_FALSE / ENUMERATION)

Both sides are normalized before comparison:

- **Case insensitive** — `JavaScript` matches `javascript`
- **Whitespace** — leading/trailing trimmed, internal runs collapsed
- **Punctuation** — most punctuation stripped (hyphens kept)
- **Diacritics** — `brasília` matches `brasilia`

## Validation on import

- Each file is one transaction — if a single question is invalid, the whole batch rolls back.
- `MULTIPLE_CHOICE`: ≥ 2 choices, **exactly 1** correct.
- `MULTI_SELECT`: ≥ 2 choices, ≥ 1 correct.
- `IDENTIFICATION`: non-blank `answer` (string or array).
- `TRUE_FALSE`: `answer` is the string `"true"` or `"false"`.
- `ENUMERATION`: ≥ 2 `items`.
- Repeated uploads **append** to the same category — never replace.


## Optional fields

### Per-category

- `timeLimitMinutes` *(optional, integer, >= 1)* — turns on the actual-exam
  countdown for this category. The countdown appears on the Exam screen, and
  the exam auto-submits when it reaches 0. Omit the field (or set it to 0) to
  disable the timer. Practice mode is never timed. Example: see
  `14-with-timer.json`.

### Per-question

- `points` *(optional, number, default 1)* — how many points this question is
  worth. Decimals are allowed (`0.5`, `1.5`, `2.5`, …). Useful for weighting
  harder problems. Example: see `13-with-points.json`.
- `scoringMode` *(optional)* — how partial credit is computed for questions
  that have more than one piece to answer (ENUMERATION, MULTI_SELECT, MATCHING).
  Options:
  - `BINARY` — full points iff everything is correct, else 0. Default for
    single-answer types.
  - `PARTIAL` — `(correct / total) × points`. Default for ENUMERATION and
    MATCHING.
  - `RIGHT_MINUS_WRONG` — `max(0, (correct − wrong) / total) × points`.
    SAT-style, discourages guessing.
- `hint` *(optional)* — shown on the Exam screen with the question. Useful for
  IDENTIFICATION (e.g. `"_ _ _ _"` or `"Starts with S"`).
- `imageUrl` *(optional)* — URL of a picture shown with the question. Choices
  can carry their own `imageUrl` too.

## Round-tripping

Any category can be exported as a JSON file from the **Categories** page
(the ⬇ button) or the **Manage** page (the **Export** button). The export
uses the same shape as these samples, so you can re-import to recreate the
category elsewhere.
