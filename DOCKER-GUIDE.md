# Docker — Concepts, Components, and Commands

A reference guide for understanding Docker and the commands you'll use with this app. For quick "how do I rerun?" recipes, see [`DOCKER.md`](./DOCKER.md).

---

## Table of contents

1. [What is Docker?](#1-what-is-docker)
2. [Core concepts](#2-core-concepts)
3. [How this app uses Docker](#3-how-this-app-uses-docker)
4. [Essential commands](#4-essential-commands)
5. [Data persistence model](#5-data-persistence-model)
6. [Inspecting a running app](#6-inspecting-a-running-app)
7. [Debugging tips](#7-debugging-tips)
8. [Cleanup](#8-cleanup)
9. [Glossary](#9-glossary)

---

## 1. What is Docker?

Docker lets you package an application (and everything it needs: libraries, config, OS tools) into a **container** — a lightweight, isolated unit that runs the same way everywhere.

### Why we use it here

- **Reproducibility.** Your Mac, your friend's Mac, or a Linux server — same containers, same behavior.
- **Easy multi-service orchestration.** Postgres + backend + frontend all stand up together with one command.
- **No "install the wrong version" nightmares.** Java 23, Node 20, Postgres 17 — all pinned in the Dockerfiles. You don't install any of them on your host.
- **Clean teardown.** When you're done, containers go away. No leftover services lingering in your system.

---

## 2. Core concepts

### 2.1 Image

A **recipe** — a read-only blueprint built from a `Dockerfile`. It contains the OS, installed dependencies, and your application code.

- Think of an image like a class in OOP.
- Built with `docker build` (or implicitly with `docker compose build`).
- Lives in Docker's local image store until you delete it.
- Can be pushed to / pulled from registries like Docker Hub.

**In this app:**
- `backend/Dockerfile` builds an image containing JRE 23 + the compiled Spring Boot JAR.
- `frontend/Dockerfile` builds an image containing nginx + the compiled Angular bundle.
- `postgres:17-alpine` is pulled ready-made from Docker Hub.

### 2.2 Container

A **running instance** of an image.

- Think of a container like an object in OOP — an instance of the image.
- Containers are **ephemeral**. Stop one, its filesystem changes are gone (unless you mounted a volume).
- Multiple containers can run from the same image.
- Started with `docker run` or `docker compose up`.
- Have their own isolated filesystem, network interface, and process space.

**In this app:**
- `exam_practice_db` — one container running Postgres
- `exam_practice_backend` — one container running Spring Boot
- `exam_practice_frontend` — one container running nginx

### 2.3 Volume

A **persistent storage area** that lives outside any container. Containers mount volumes to read/write files that need to survive container destruction.

- Volumes are **persistent by default** — they survive `docker compose down`, image rebuilds, even Docker Desktop restarts.
- Only destroyed when you explicitly say so (`-v` flag or `docker volume rm`).
- Named volumes (like ours) live in Docker's own storage area, not in your project folder.

**In this app:**
- `exam_practice_pgdata` — the volume where Postgres stores its database files.
- Defined in `docker-compose.yml` under the `volumes:` section at the bottom.

### 2.4 Network

A **virtual network** that lets containers talk to each other by name.

- Docker Compose auto-creates a network for all services in your `docker-compose.yml`.
- Services on the same network resolve each other by **service name** (DNS).
- No network configuration needed from you — Compose handles it.

**In this app:**
- Backend connects to Postgres using `postgres` (the service name) as the hostname, not `localhost`.
- That's why `DB_HOST: postgres` in the backend's environment in `docker-compose.yml`.

### 2.5 Dockerfile

A **text file with build instructions** that produces an image. One Dockerfile → one image.

Basic syntax:
```dockerfile
FROM <base-image>              # start from an existing image
WORKDIR /app                   # set working directory inside the image
COPY . .                       # copy files from host to image
RUN <command>                  # execute during build (e.g. install deps)
EXPOSE 8080                    # document which port the container listens on
CMD ["java", "-jar", "app.jar"] # the command to run when container starts
```

**Multi-stage builds** (used in our Dockerfiles) use multiple `FROM` statements to separate "build-time" tools from "run-time" artifacts. Example from our backend:

```dockerfile
# Stage 1: build — has Maven + JDK, used to compile the JAR
FROM maven:3.9-eclipse-temurin-23 AS build
...
RUN mvn clean package

# Stage 2: runtime — only has the JRE, much smaller image
FROM eclipse-temurin:23-jre
COPY --from=build /build/target/*.jar app.jar
```

Result: the final image is slim (just the JRE + JAR), without the Maven and compiler bloat.

### 2.6 Docker Compose

A **tool for defining and running multi-container apps**. Everything in one YAML file (`docker-compose.yml`):

- Which services to run (containers)
- What image or Dockerfile each uses
- What ports to expose
- What environment variables to pass
- Which volumes to mount
- What services depend on which (startup ordering)

Then one command (`docker compose up`) starts everything.

---

## 3. How this app uses Docker

### 3.1 Services (containers)

```
┌──────────────────────────────────────────────────────────────┐
│  Docker network (auto-created by docker-compose)             │
│                                                               │
│  ┌──────────────────┐  ┌──────────────────┐  ┌────────────┐  │
│  │ exam_practice_   │  │ exam_practice_   │  │ exam_      │  │
│  │ frontend         │──│ backend          │──│ practice_  │  │
│  │ (nginx)          │  │ (Spring Boot)    │  │ db         │  │
│  │                  │  │                  │  │ (Postgres) │  │
│  │ Internal: 80     │  │ Internal: 8080   │  │ Internal:  │  │
│  │ Host:     4200   │  │ Host:     8080   │  │ 5432       │  │
│  │                  │  │                  │  │ Host: 5432 │  │
│  └──────────────────┘  └──────────────────┘  └─────┬──────┘  │
│                                                   │          │
│                                                   ▼          │
│                                       ┌───────────────────┐  │
│                                       │ exam_practice_    │  │
│                                       │ pgdata (volume)   │  │
│                                       └───────────────────┘  │
└──────────────────────────────────────────────────────────────┘
```

### 3.2 Why the backend connects to `postgres` not `localhost`

Inside the Docker network, each container's "localhost" is itself. If the backend tried `localhost:5432`, it would hit its own port 5432 (nothing there).

Instead, containers address each other by **service name** on the shared network:
- Backend: `DB_HOST=postgres` → the postgres container
- Backend container's **internal port**: 5432 (the postgres container actually listens on 5432)
- Host-to-container **port mapping**: `5432:5432` just exposes it to your Mac too

### 3.3 Why ports can differ between host and container

In `docker-compose.yml`:
```yaml
ports:
  - "4200:80"      # host 4200 → container 80 (nginx default)
  - "8080:8080"    # host 8080 → container 8080 (Spring Boot)
  - "5432:5432"    # host 5432 → container 5432 (Postgres)
```

Left side = host port (what you type in your browser or psql command).
Right side = container port (what the service inside actually listens on).

This is why the frontend container internally uses port 80 (standard nginx) but you reach it on 4200 in your browser.

---

## 4. Essential commands

All commands assume you're in the project root (where `docker-compose.yml` lives).

### 4.1 Starting & stopping

```bash
# Start everything, logs stream to this terminal
docker compose up

# Start everything in the background (detached)
docker compose up -d

# Start and rebuild images from source (after code changes)
docker compose up --build

# Stop containers gracefully, keep everything else
Ctrl+C                 # in the foreground terminal
docker compose stop    # if running detached

# Stop and remove containers (volumes + images stay)
docker compose down

# Stop, remove containers, AND delete volumes (NUKES your database)
docker compose down -v

# Stop, remove containers, AND delete images built for this project
docker compose down --rmi local

# Both of the above together — true "clean slate"
docker compose down -v --rmi local
```

### 4.2 Restarting specific services

```bash
# Restart one service without rebuilding
docker compose restart backend

# Start only a specific service (useful in dev mode when you only want Postgres)
docker compose up -d postgres

# Stop a specific service
docker compose stop frontend
```

### 4.3 Building images

```bash
# Build all images without starting them
docker compose build

# Build without any cache (forces re-download of every layer — slow but thorough)
docker compose build --no-cache

# Build a specific service
docker compose build backend
```

### 4.4 Inspecting

```bash
# List running containers for this project
docker compose ps

# List all containers (even stopped) across all projects
docker ps -a

# List all images on your system
docker images

# List volumes
docker volume ls

# List networks
docker network ls

# Show live resource usage per container
docker stats
```

### 4.5 Logs

```bash
# Show all logs for all services (one-shot)
docker compose logs

# Follow logs live (like `tail -f`)
docker compose logs -f

# Logs for one service
docker compose logs backend
docker compose logs -f backend --tail=50

# Last 100 lines of all logs
docker compose logs --tail=100
```

### 4.6 Running commands inside a container

```bash
# Open a bash shell inside the backend container
docker compose exec backend bash
docker compose exec backend sh       # if bash isn't available

# Run a one-shot command
docker compose exec backend ls /app

# Connect to Postgres using the container's own psql client
docker compose exec postgres psql -U postgres -d exam_practice
```

### 4.7 Information commands

```bash
# Show full config (merged docker-compose.yml + any .env substitutions)
docker compose config

# Show versions
docker version
docker compose version

# Show what port host is mapped to a container port
docker compose port backend 8080
```

---

## 5. Data persistence model

**This is the critical mental model to internalize.**

```
┌──────────────────────────────────────────────────────┐
│                  IMAGE (recipe)                      │
│  Rebuilds on `docker compose up --build`             │
└──────────────────────────────────────────────────────┘
                        │ instantiates
                        ▼
┌──────────────────────────────────────────────────────┐
│               CONTAINER (running)                    │
│  Ephemeral — removed on `docker compose down`        │
│  Filesystem changes lost (unless written to volume)  │
└──────────────────────────────────────────────────────┘
                        │ mounts
                        ▼
┌──────────────────────────────────────────────────────┐
│                  VOLUME (persistent)                 │
│  Survives everything EXCEPT `-v` flag or             │
│  explicit `docker volume rm`                         │
└──────────────────────────────────────────────────────┘
```

### Result

| Action | Image | Container | Volume (your data) |
|---|---|---|---|
| `Ctrl+C` / `docker compose stop` | ✅ | ✅ (just stopped) | ✅ |
| `docker compose down` | ✅ | ❌ removed | ✅ |
| `docker compose up --build` | 🔄 rebuilt | 🔄 new container | ✅ unchanged |
| `docker compose down -v` | ✅ | ❌ | ❌ **DATA GONE** |
| `docker compose down --rmi local` | ❌ | ❌ | ✅ |
| Mac reboot | ✅ | ❌ (needs `up`) | ✅ |

### Why this is good

- You can iterate on code all day without worrying about data loss.
- Your friend can `git pull && docker compose up --build` and keep their users/questions.
- Only the explicit `-v` is destructive — hard to do by accident.

### The one gotcha

If you want to simulate what a **brand new install** looks like (e.g., to test what your friend sees on first run), you need `docker compose down -v` then `docker compose up --build`. Otherwise your dev data makes testing unrealistic.

---

## 6. Inspecting a running app

### Check what's up

```bash
docker compose ps
```

Expected output:
```
NAME                      COMMAND                  STATUS         PORTS
exam_practice_db          "docker-entrypoint.s…"   Up (healthy)   0.0.0.0:5432->5432/tcp
exam_practice_backend     "java -jar app.jar"      Up             0.0.0.0:8080->8080/tcp
exam_practice_frontend    "nginx -g 'daemon of…"   Up             0.0.0.0:4200->80/tcp
```

### Peek inside Postgres

```bash
docker compose exec postgres psql -U postgres -d exam_practice
```

Then at the `exam_practice=#` prompt:
```sql
\dt                           -- list tables
SELECT COUNT(*) FROM users;   -- how many registered users
SELECT * FROM flyway_schema_history;  -- which migrations have run
\q                            -- quit
```

### Check backend internal state

```bash
docker compose exec backend sh
cat /app/app.jar | head -c 20   -- verify the JAR exists
exit
```

### Check frontend served files

```bash
docker compose exec frontend sh
ls /usr/share/nginx/html        -- list what nginx is serving
exit
```

---

## 7. Debugging tips

### Build failures

```bash
docker compose build --no-cache <service>
```

Forces a fresh build. Slow but surfaces hidden issues (missing deps, outdated cache).

### "It works for me but not my friend"

Confirm their state matches yours:

```bash
docker compose ps              # same services up?
docker compose logs backend    # any errors in the logs?
git log -1 --oneline           # same commit?
```

### Port already in use

```
Error: bind: address already in use
```

Something's already on that port. Find it:

```bash
# macOS
lsof -iTCP:5432 -sTCP:LISTEN

# or stop every Docker container system-wide
docker stop $(docker ps -q)
```

Or change the host port in `.env` (e.g., `DB_PORT=5433`).

### Flyway migration failed

```bash
docker compose logs backend | grep -A 20 "Migration failed"
```

Options to recover:
1. **Fix the SQL** in the migration file, delete the failed row from `flyway_schema_history`, re-run.
2. **Nuke and retry** if there's no real data: `docker compose down -v && docker compose up --build`.

### Container keeps restarting

```bash
docker compose logs <service> --tail=100
```

The last 100 lines before the crash usually tell you why. Common causes:
- Missing env var → log shows "property not set"
- DB not ready → backend restart until Postgres health check passes
- Compilation / JS error → shows in backend/frontend startup logs

---

## 8. Cleanup

Docker can accumulate stuff over time. Periodically prune.

### Project-only cleanup

```bash
# Remove this project's containers, volumes, and built images
docker compose down -v --rmi local
```

### System-wide cleanup (be careful — affects every Docker project)

```bash
# Remove dangling images, stopped containers, unused networks
docker system prune

# Also remove volumes not currently attached to any container
docker system prune --volumes

# Remove EVERYTHING unused (images, containers, networks, volumes)
docker system prune -a --volumes
```

### See how much space Docker is using

```bash
docker system df
```

Sample output:
```
TYPE            TOTAL   ACTIVE   SIZE      RECLAIMABLE
Images          15      3        8.2GB     5.1GB (62%)
Containers      3       3        450MB     0B (0%)
Local Volumes   5       1        180MB     150MB (83%)
```

`RECLAIMABLE` tells you how much `docker system prune` would free.

---

## 9. Glossary

| Term | Meaning |
|---|---|
| **Image** | Immutable blueprint for a container. Built from a Dockerfile. |
| **Container** | A running instance of an image. Ephemeral. |
| **Volume** | Persistent storage mounted into a container. Survives container destruction. |
| **Dockerfile** | Text file with build instructions for an image. |
| **docker-compose.yml** | Config file describing multi-container apps and their relationships. |
| **Service** | A named container definition in docker-compose. |
| **Network** | Virtual network letting containers talk to each other by service name. |
| **Registry** | A repository of images. Docker Hub is the default public one. |
| **Tag** | A label on an image (e.g., `postgres:17-alpine`). After `:` is the tag. |
| **Layer** | A single step in a Dockerfile's build. Docker caches layers for speed. |
| **Multi-stage build** | A Dockerfile that uses multiple `FROM` to produce a slim final image. |
| **Mount** | Attaching a volume (or host path) into a container's filesystem. |
| **Detached mode** | Running containers in the background (`-d` flag). |
| **Exec** | Running a command inside an already-running container. |
| **Daemon** | The Docker engine itself (started by Docker Desktop). |

---

## Where to go next

- For the practical "which command when" cheat sheet: [`DOCKER.md`](./DOCKER.md)
- For the general update workflow (git + docker together): [`UPDATING.md`](./UPDATING.md)
- For how this app is architected: [`DESIGN.md`](./DESIGN.md)
- Official Docker docs: https://docs.docker.com/
- Docker Compose reference: https://docs.docker.com/compose/compose-file/
