# Exam Practice App

A local self-study application where you can:
- Register / login (JWT auth)
- Build question banks across multiple categories
- Take **practice** or **actual** exams (actuals are persisted with scores + history)
- Get immediate feedback on every answer — right / partial / wrong + correct answer + your own explanation
- Upload question banks as JSON (any mix of types in one file)
- **Export** any category back to a JSON file you can re-import (or share with a friend)
- Choose how many questions per exam (5 / 10 / 20 / 50 / all)
- Set an **optional per-category timer** that counts down during actual exams
- Score with **custom point values** per question and three partial-credit modes
- Manage your questions in a built-in admin UI (add / edit / delete per question or whole category)
- Review past exams question-by-question in the history detail page

## Supported question types

- **`IDENTIFICATION`** — short free-text answer; multiple accepted spellings; lenient matching (case / whitespace / punctuation / diacritic insensitive); optional **hint** shown with the prompt
- **`MULTIPLE_CHOICE`** — one correct option among many; choices shuffled on every exam
- **`TRUE_FALSE`** — a statement to mark True or False
- **`ENUMERATION`** — user lists N items; order doesn't matter; feedback shows which were right/missed/extra; partial-credit by default
- **`MULTI_SELECT`** — check all that apply; grading mode configurable (binary, partial, right-minus-wrong)
- **`MATCHING`** — drag-and-drop pairs; partial-credit by default

All types support an optional **image** on the question, MC / MULTI_SELECT also support per-choice images, and every question carries an optional **points** value (default 1) and **scoring mode**.

## Scoring modes (per question)

- **`BINARY`** (default for single-answer types) — full points iff perfectly correct, else 0
- **`PARTIAL`** (default for ENUMERATION / MATCHING) — `(correct / total) × points`
- **`RIGHT_MINUS_WRONG`** — `max(0, (correct − wrong) / total) × points` — SAT-style, discourages guessing

See `samples/13-with-points.json` and `samples/14-with-timer.json` for examples.

## Stack

- **Backend:** Spring Boot 3.5 (Java 23), Spring Security + JWT, Spring Data JPA, Flyway, PostgreSQL 17
- **Frontend:** Angular 19 (standalone components + signals)
- **Database:** PostgreSQL 17
- **Packaging:** Docker + Docker Compose

---

## 🚀 Quick start with Docker (recommended)

**Prerequisites:**
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) — pick the right installer for your chip (Mac Apple Silicon vs Intel)
- [Git](https://git-scm.com/downloads) (preinstalled on Mac/Linux)

**Setup:**

```bash
# 1. Clone the repo
git clone <this-repo-url>
cd augmented-intelligence

# 2. Create your .env
cp .env.example .env

# 3. Edit .env and set:
#    - DB_PASSWORD   (any password you want)
#    - JWT_SECRET    (long random string; generate with `openssl rand -base64 48`)

# 4. Start everything
docker compose up
```

**First run takes 5-10 minutes** — Docker downloads base images (~1GB) and builds the backend + frontend containers. Subsequent `docker compose up` calls are seconds.

Then open: **http://localhost:4200**

To stop: `Ctrl+C`, or `docker compose down` if running detached.
To reset the database entirely: `docker compose down -v` (deletes the postgres volume).

Full docker command reference: see [`DOCKER.md`](./DOCKER.md).

---

## 🛠 Local development (for making changes to the code)

If you want to edit code with hot-reload, run things outside Docker:

### Prerequisites
- **Java 21+** → [adoptium.net](https://adoptium.net) (project uses Java 23)
- **Maven 3.9+** → `brew install maven` on Mac
- **Node.js 20+** → [nodejs.org](https://nodejs.org)
- **Docker Desktop** (just for Postgres)

### Running

Keep Postgres in Docker but run the apps natively for fast iteration:

```bash
# Terminal 1: Postgres only
docker compose up -d postgres

# Terminal 2: Backend with devtools hot-reload
cd backend
mvn spring-boot:run

# Terminal 3: Angular dev server with HMR
cd frontend
npm install  # first time only
npm start
```

Open http://localhost:4200. Any code change auto-reloads.

> **Note:** when Postgres runs via `docker compose up -d postgres` and your native setup already has PostgreSQL on port 5432, change `DB_PORT=5433` (or any free port) in your `.env` to avoid a conflict.

---

## 🧪 Try it out

Once it's up:

### Through the UI
1. Open http://localhost:4200
2. Register an account
3. Go to **Import** and upload any file from `samples/` (e.g., `samples/01-aws-solutions-architect.json`)
4. Go to **Categories** → pick a length (or leave "All") → click **Practice** or **Take exam**
5. Answer questions, get immediate feedback

### Try the newer features

- `samples/11-matching.json` — drag-and-drop matching pairs
- `samples/12-with-hints.json` — hints shown alongside the question
- `samples/13-with-points.json` — weighted points + all three scoring modes
- `samples/14-with-timer.json` — per-category countdown timer (10 min)

### Export a category

On the **Categories** page click the ⬇ button on any card, or on the **Manage** page click **Export**. You get a JSON file that re-imports to recreate the entire category, timer and all. Perfect for sharing a bank with a friend or backing up before experiments.

### Through the API (curl)

See [`API.md`](./API.md) for full documentation. Quick smoke test:

```bash
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"fiecl","email":"me@example.com","password":"test1234"}' \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

curl -s -X POST http://localhost:8080/api/import/questions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d @samples/01-aws-solutions-architect.json

curl -s http://localhost:8080/api/categories -H "Authorization: Bearer $TOKEN"
```

---

## 📁 Project layout

```
.
├── docker-compose.yml       # Postgres + backend + frontend
├── .env.example             # Copy to .env and fill in
├── samples/                 # Example question banks (JSON)
├── backend/
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/                 # Spring Boot source
└── frontend/
    ├── Dockerfile
    ├── nginx.conf           # Serves the built Angular bundle
    ├── package.json
    └── src/                 # Angular source
```

## 📄 Docs

- [`README.md`](./README.md) — you are here (setup + run)
- [`DESIGN.md`](./DESIGN.md) — architecture, data model, extensibility
- [`API.md`](./API.md) — full REST endpoint reference
- [`DOCKER.md`](./DOCKER.md) — docker command cheat sheet
- [`DOCKER-GUIDE.md`](./DOCKER-GUIDE.md) — deeper Docker concepts
- [`UPDATING.md`](./UPDATING.md) — how to publish/pull updates (git + docker compose)
- [`FEATURES.md`](./FEATURES.md) — complete index of what the app does
- [`DISTRIBUTION.md`](./DISTRIBUTION.md) — ship as Docker images without exposing source
- [`samples/README.md`](./samples/README.md) — JSON upload format reference

## Upload format — mix types freely

A single file can carry any mix of types under one category:

```json
{
  "category": "Spring Boot Mixed Review",
  "timeLimitMinutes": 20,
  "questions": [
    {
      "type": "TRUE_FALSE",
      "text": "Spring Boot defaults to port 8080.",
      "answer": ["true"]
    },
    {
      "type": "IDENTIFICATION",
      "text": "What file does Maven use for build config?",
      "answer": ["pom.xml", "the pom"],
      "hint": "Starts with P"
    },
    {
      "type": "MULTIPLE_CHOICE",
      "text": "Which annotation marks a class as a REST controller?",
      "points": 2,
      "choices": [
        { "text": "@Controller",     "correct": false },
        { "text": "@RestController", "correct": true }
      ]
    },
    {
      "type": "ENUMERATION",
      "text": "List three common HTTP methods used in REST.",
      "items": ["GET", "POST", "PUT"],
      "points": 3,
      "scoringMode": "PARTIAL"
    },
    {
      "type": "MULTI_SELECT",
      "text": "Which of these are Spring annotations?",
      "scoringMode": "RIGHT_MINUS_WRONG",
      "choices": [
        { "text": "@Component", "correct": true },
        { "text": "@Service",   "correct": true },
        { "text": "@Function",  "correct": false }
      ]
    },
    {
      "type": "MATCHING",
      "text": "Match each annotation to its primary role.",
      "pairs": [
        { "left": "@Entity",      "right": "JPA table mapping" },
        { "left": "@RestController","right": "REST endpoint class" },
        { "left": "@Autowired",   "right": "Dependency injection" }
      ]
    }
  ]
}
```

- `timeLimitMinutes` on the category is optional — leave it out for no timer.
- `points` is optional — default is 1.
- `scoringMode` is optional — defaults to `PARTIAL` for ENUMERATION / MATCHING, `BINARY` for everything else.
- `hint` on a question is optional.
- `imageUrl` can be set on a question and on each MC / MULTI_SELECT choice.

Repeated imports append questions — they don't replace. Categories are created on-the-fly if they don't exist. See `samples/README.md` for the full schema per type.
