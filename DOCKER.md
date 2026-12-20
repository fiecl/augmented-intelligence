# Docker — How to (Re)Run the App

Every Docker command you'll actually use, grouped by scenario. All commands assume you're in the project root (where `docker-compose.yml` lives).

---

## TL;DR cheat sheet

| Scenario | Command |
|---|---|
| Normal run (no code changes) | `docker compose up` |
| After **any code change** | `docker compose up --build` |
| Stop (containers keep data) | `Ctrl+C` in the terminal |
| Stop and clean up containers | `docker compose down` |
| Reset database (wipe ALL data) | `docker compose down -v` then `docker compose up --build` |
| See what's running | `docker compose ps` |
| Tail live logs | `docker compose logs -f` |
| Logs for one service | `docker compose logs -f backend` |

---

## First time setup

See [`README.md`](./README.md) — covers installing Docker Desktop and creating your `.env`.

Once you've done that once, you never redo it.

---

## Scenario A — Normal run (nothing changed)

```bash
docker compose up
```

- Starts the 3 containers (postgres, backend, frontend)
- Uses cached images — fast, usually < 30 seconds
- Logs stream to your terminal
- Open http://localhost:4200

To stop: `Ctrl+C` in that terminal.

### Run in background (detached mode)

```bash
docker compose up -d
```

Containers run silently in the background. You get your terminal prompt back. To see logs anyway:

```bash
docker compose logs -f
```

To stop detached containers:

```bash
docker compose down
```

---

## Scenario B — You (or your friend) pulled code changes

This is the **most common case** going forward. Any time:

- You pulled new commits (`git pull`)
- You re-downloaded the ZIP
- You edited any file in `backend/` or `frontend/`

...you need to **rebuild** the images, not just reuse the cached ones:

```bash
# 1. Stop current run if it's going
# Ctrl+C in the docker compose terminal (or `docker compose down` if detached)

# 2. Rebuild + start
docker compose up --build
```

The `--build` flag forces Docker to re-run the Dockerfiles with the new code.

Typical rebuild time:
- **Backend code change (Java file):** ~1-2 minutes (Maven re-compiles)
- **Frontend code change (TypeScript / HTML / SCSS):** ~2-3 minutes (npm + Angular rebuild)
- **No code changes, just docker-compose edit:** ~5 seconds

Your **database stays intact** across rebuilds — the postgres data lives in a Docker volume separate from the container. **Uploaded images** also persist via a second named volume (`uploads_data` → `/app/uploads` inside the backend).

---

## Scenario C — Schema change (new Flyway migration)

If a code update includes a new file in `backend/src/main/resources/db/migration/` (e.g., `V3__*.sql`):

**No manual step.** Flyway auto-runs new migrations on backend startup. Just:

```bash
docker compose up --build
```

Watch the logs. You'll see something like:

```
Flyway Community Edition ... by Redgate
...
Migrating schema "public" to version "3 - new question types and images"
Successfully applied 1 migration to schema "public"
```

Your existing data is preserved (migrations are additive).

---

## Scenario D — Something's broken, nuke and restart

If the containers are in a weird state:

```bash
docker compose down         # removes containers (keeps data)
docker compose up --build   # rebuild and restart
```

If that's still weird, go nuclear — wipes database too:

```bash
docker compose down -v      # -v also removes the postgres volume
docker compose up --build
```

⚠️ **`-v` deletes your users, questions, and exam history.** You'll re-register and re-import from `samples/`.

---

## Scenario E — You added a new env var

If the `.env.example` was updated with a new variable:

1. Open your `.env` in TextEdit: `open -e .env`
2. Add the new line (whatever your friend / the update told you to set)
3. Save, close
4. `docker compose up --build`

Env vars are read at container startup, not during the build, so a restart is enough — but `--build` doesn't hurt.

---

## Checking on things

### What's running?

```bash
docker compose ps
```

Should show 3 services, all with `STATUS: Up`. Any `Exit X` = that service crashed.

### Why is a service exiting?

```bash
docker compose logs backend     # or postgres, or frontend
```

The last several hundred lines usually reveal the problem.

### Resource usage

```bash
docker stats
```

Live CPU/memory per container. `Ctrl+C` to exit.

### Where's my data stored?

```bash
docker volume ls | grep exam
# → exam_practice_pgdata
```

That's your postgres data. It survives `docker compose down` and container rebuilds.

---

## Common errors

### `Bind for 0.0.0.0:5432 failed: port is already allocated`

Something's already using port 5432 (probably a native Postgres install).

**Fix:** edit `.env` and set `DB_PORT=5433` (or any free port). This changes which host port Docker maps to; the backend container still talks to postgres on its internal 5432.

### `Cannot connect to the Docker daemon`

Docker Desktop isn't running. Open it, wait for "Docker Desktop is running," then retry.

### `invalid reference format` or build errors mentioning volume paths

Weird path issue — usually fixed by:

```bash
docker compose down
docker system prune -f
docker compose up --build
```

### Frontend loads but shows blank page or old UI

Browser cached the old Angular bundle. **Hard refresh:** `Cmd+Shift+R` (Mac) or `Ctrl+Shift+R` (Windows/Linux).

### Build hangs on Maven / npm step

First build downloads lots of dependencies. Be patient — ~5-10 min on a reasonable connection. If it legitimately hangs for 15+ min, `Ctrl+C` and try:

```bash
docker compose build --no-cache
docker compose up
```

---

## What each thing does

- **`docker compose up`** — ensure images exist + start containers. Uses cache if possible.
- **`--build`** — rebuild images from source, then start. Use after code changes.
- **`-d`** — detached (background). Containers keep running after you close the terminal.
- **`docker compose down`** — stop and remove containers. Data volumes stay.
- **`docker compose down -v`** — also remove volumes (destroys data).
- **`docker compose logs`** — show all logs (or `logs -f` to tail live).
- **`docker compose ps`** — show container states.
- **`docker compose restart backend`** — restart one service without rebuilding.

---

## Commands you'll never need (but will see online)

- `docker compose build` by itself (without `up`) — just rebuilds images without running them.
- `docker compose stop` — like `down` but keeps containers (not just data). Rarely useful; prefer `down`.
- `docker system prune` — cleans up everything unused across all projects. Only use if you know what you're doing.

---

## Which scenario am I in?

Decision tree:

```
Did you change code (or pull / re-download)?
├── YES → docker compose up --build   (Scenario B)
└── NO  → docker compose up           (Scenario A)

Is a container crashing?
├── Check:  docker compose logs <service>
├── Still broken? Try:  docker compose down && docker compose up --build  (Scenario D)
└── Really broken? Nuke data:  docker compose down -v && docker compose up --build

Did .env change?
└── Edit .env to add any new vars, then docker compose up --build  (Scenario E)
```

For the *why* of code update workflow (who runs what when you push changes vs. when you pull them), see [`UPDATING.md`](./UPDATING.md).
