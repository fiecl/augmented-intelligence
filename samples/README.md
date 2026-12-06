# Sample Question Banks

Ready-to-import JSON files showing different shapes and categories. Each file is a self-contained category you can upload independently.

## Files

| File | Category | Questions | Types used |
|---|---|---|---|
| `01-aws-solutions-architect.json` | AWS Solutions Architect | 10 | Mixed |
| `02-javascript-fundamentals.json` | JavaScript Fundamentals | 10 | Mixed |
| `03-postgresql-basics.json` | PostgreSQL Basics | 8 | Mixed |
| `04-world-capitals.json` | World Capitals | 10 | Identification-heavy |
| `05-identification-only.json` | Math Facts | 6 | Identification only |
| `06-multiple-choice-only.json` | HTTP Status Codes | 6 | Multiple-choice only |

## How to import them

### UI
1. Start the frontend: `cd frontend && npm start`
2. Open http://localhost:4200 → login → Import
3. Upload a file or paste its contents
4. Click Import

### curl
```bash
TOKEN="your-jwt-token-from-login"

for file in samples/*.json; do
  echo "Importing $file..."
  curl -s -X POST http://localhost:8080/api/import/questions \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d @"$file"
  echo
done
```

## JSON shape reference

```jsonc
{
  "category": "<string, required>",
  "questions": [
    {
      // MULTIPLE_CHOICE form:
      "type": "MULTIPLE_CHOICE",
      "text": "The question prompt",
      "explanation": "Shown as feedback after answering (optional)",
      "choices": [
        { "text": "Option A", "correct": false },
        { "text": "Option B", "correct": true },
        { "text": "Option C", "correct": false }
      ]
    },
    {
      // IDENTIFICATION form:
      "type": "IDENTIFICATION",
      "text": "The question prompt",
      "explanation": "Shown as feedback after answering (optional)",
      "answer": "the correct answer (compared case-insensitively, trimmed)"
    }
  ]
}
```

### Validation rules

- `category` must be a non-blank string. If it already exists, new questions are **appended** to it (uploads are additive).
- Each question needs `type` + `text`. `explanation` is optional.
- `MULTIPLE_CHOICE` needs **≥ 2 choices** and **exactly 1** with `"correct": true`.
- `IDENTIFICATION` needs a non-blank `answer`.
- If any single question is malformed, the whole batch is rejected (transactional).

## Making your own

Copy any sample, change the `category` name, and replace the questions. Keep the shape identical. You can mix `MULTIPLE_CHOICE` and `IDENTIFICATION` in the same file freely.
