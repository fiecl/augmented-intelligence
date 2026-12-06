# Exam Practice App

A local self-study application where you can:
- Register / login
- Take **practice** or **actual** exams (actual exams get stored with scores)
- See immediate feedback on wrong answers
- Upload question banks as JSON
- Organize questions by category
- Manage your questions in a built-in admin UI
- Support identification and multiple-choice formats (more types extensible later)

## Stack

- **Backend:** Spring Boot 3.5 (Java 23), Spring Security + JWT, Spring Data JPA, Flyway, PostgreSQL 17
- **Frontend:** Angular 19 (standalone components + signals)
- **Database:** PostgreSQL 17
- **Packaging:** Docker + Docker Compose

See [`DESIGN.md`](./DESIGN.md) for the full architecture and data model, and [`API.md`](./API.md) for the REST endpoint reference.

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
4. Go to **Categories** → click **Practice** on one
5. Answer questions, get immediate feedback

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
- [`API.md`](./API.md) — REST endpoint reference
- [`samples/README.md`](./samples/README.md) — JSON upload format reference

## Upload format

See `samples/README.md` for the full reference. Minimal shape:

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
        { "text": "@RestController", "correct": true }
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

Repeated imports append questions — they don't replace. Categories are created on-the-fly if they don't exist.
