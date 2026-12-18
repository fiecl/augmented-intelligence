# Distributing without sharing source

How to let people install and run your app without giving them the source code.
Covers your options, the realistic limits of each, and the step-by-step setup
for the recommended path (pre-built Docker images).

---

## The honest reality

You **cannot** fully hide web-app source code:

- The frontend is JavaScript — anyone can read it via browser DevTools.
- The backend is compiled Java bytecode — decompilable with free tools like CFR / JADX / IntelliJ.
- Docker images are tar archives — anyone can `docker save` + `tar -xf` and peek inside.

What you **can** achieve is: *"the source isn't sitting in a Git repo for the recipient to browse."* That stops 99% of recipients. The remaining 1% could dig it out, but if they're that motivated, only commercial obfuscation + significant effort really blocks them — and even then, not completely.

For a study app shared with friends, this is overwhelmingly fine.

---

## Your options

### A. Pre-built Docker images (recommended) ⭐

You build the images once, push them to a container registry, and give recipients a tiny `docker-compose.release.yml` that *references* those published images instead of building from local source.

**What they need:** Docker Desktop. Nothing else — no Java, Node, Maven, or the project repo.

**Pros:** small amount of work (~1 hour), cross-platform, easy updates, source stays with you.
**Cons:** still needs Docker; images are inspectable (but takes effort).

### B. Native desktop app (Electron / Tauri)

Wrap the whole thing in a single desktop installer (`.dmg` / `.exe` / `.deb`). Feels native, no Docker required.

**Pros:** feels native, smaller platform footprint.
**Cons:** ~1-2 weeks of work, need to embed PostgreSQL or switch to SQLite, cross-platform builds + signing + notarization overhead, updater infrastructure.

### C. Managed hosting (you host it)

Put the app on a $5/mo VPS. Friends get a URL. They never have a binary at all.

**Pros:** zero friction for recipients; truly no source leaves.
**Cons:** you're now a service operator (uptime, backups, security patches); their data lives on your server.

### D. Add code obfuscation

ProGuard/R8 for Java + Terser mangling for JS. Combines with any of the above. Moderate deterrence; not a different category of security.

---

# Setup guide for Option A (pre-built Docker images)

This section is the actual recipe. Follow the steps once; after that, every release is 2 commands.

## One-time setup

### 1. Create a container registry account

Pick one — both are free:

- **Docker Hub** — public repos free, 1 private repo free; good default for personal projects. Sign up at <https://hub.docker.com>.
- **GitHub Container Registry (GHCR)** — unlimited public repos free, generous private quota; convenient if the source repo is already on GitHub. No separate signup; you use your GitHub account.

Decide:
- Public repo = anyone with the image name can pull it. Fine if source isn't secret but you want easy install.
- Private repo = only people you've granted access can pull. Use this if you want to control who runs the app.

This guide uses **GHCR + private repos** as the example; substitute your Docker Hub namespace freely.

### 2. Log in from your Mac

```bash
# For GHCR, create a Personal Access Token with 'write:packages' + 'read:packages'
# at https://github.com/settings/tokens
export CR_PAT=<your-token>
echo $CR_PAT | docker login ghcr.io -u <your-github-username> --password-stdin

# OR for Docker Hub:
docker login
```

### 3. Pick image names

Replace `<owner>` with your GitHub username (lowercase) or Docker Hub namespace.

```
Backend  image: ghcr.io/<owner>/exampractice-backend
Frontend image: ghcr.io/<owner>/exampractice-frontend
```

Tag each release with a semantic version (`1.0`, `1.1`, …) AND a `latest` tag.

## Per-release flow

### From the project root:

```bash
# Build both images, locally, with a version tag
VERSION=1.0

docker build -t ghcr.io/<owner>/exampractice-backend:$VERSION \
             -t ghcr.io/<owner>/exampractice-backend:latest \
             ./backend

docker build -t ghcr.io/<owner>/exampractice-frontend:$VERSION \
             -t ghcr.io/<owner>/exampractice-frontend:latest \
             ./frontend

# Push both
docker push ghcr.io/<owner>/exampractice-backend:$VERSION
docker push ghcr.io/<owner>/exampractice-backend:latest
docker push ghcr.io/<owner>/exampractice-frontend:$VERSION
docker push ghcr.io/<owner>/exampractice-frontend:latest
```

That's it. The images now live in the registry.

### Make it one command

Drop this into a shell script at the project root — `release.sh`:

```bash
#!/usr/bin/env bash
set -euo pipefail
VERSION="${1:?usage: release.sh <version>}"
OWNER="<your-github-username>"

for svc in backend frontend; do
  img="ghcr.io/$OWNER/exampractice-$svc"
  docker build -t "$img:$VERSION" -t "$img:latest" "./$svc"
  docker push "$img:$VERSION"
  docker push "$img:latest"
done

echo "Released v$VERSION"
```

Usage: `./release.sh 1.1`

## What you give your recipient

Two small files — nothing else.

### 1. `docker-compose.release.yml`

```yaml
services:
  postgres:
    image: postgres:17-alpine
    environment:
      POSTGRES_DB:       ${DB_NAME:-exam_practice}
      POSTGRES_USER:     ${DB_USER:-postgres}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER}"]
      interval: 5s
      timeout: 5s
      retries: 5

  backend:
    image: ghcr.io/<owner>/exampractice-backend:latest
    depends_on:
      postgres: { condition: service_healthy }
    environment:
      DB_HOST: postgres
      DB_PORT: 5432
      DB_NAME:     ${DB_NAME:-exam_practice}
      DB_USER:     ${DB_USER:-postgres}
      DB_PASSWORD: ${DB_PASSWORD}
      JWT_SECRET:  ${JWT_SECRET}
    ports:
      - "8080:8080"

  frontend:
    image: ghcr.io/<owner>/exampractice-frontend:latest
    depends_on:
      - backend
    ports:
      - "4200:80"

volumes:
  postgres_data:
```

Notice the `image:` lines where there used to be `build:`.

### 2. `.env.example`

```
# Password for Postgres — pick anything long.
DB_PASSWORD=change-me

# JWT signing secret — generate with:  openssl rand -base64 48
JWT_SECRET=change-me
```

### 3. `INSTALL.md` for your recipient

```markdown
# Install Exam Practice

## Prerequisites

Download **Docker Desktop**: <https://www.docker.com/products/docker-desktop/>

That's the only thing you need to install.

## Install

1. Save `docker-compose.release.yml` + `.env.example` to an empty folder.
2. Rename `.env.example` to `.env` and open it in a text editor.
3. Set `DB_PASSWORD` to any password you like (keep it long).
4. Set `JWT_SECRET`: open a terminal and run `openssl rand -base64 48`, paste the output.
5. From the same folder, in a terminal: `docker compose -f docker-compose.release.yml up -d`
6. Wait ~1 minute for the first start (it downloads the images).
7. Open <http://localhost:4200>.

## Updating

```bash
docker compose -f docker-compose.release.yml pull
docker compose -f docker-compose.release.yml up -d
```

## Stopping

```bash
docker compose -f docker-compose.release.yml down
```

(Your data is kept. To wipe it entirely, add `-v`.)
```

That's the whole experience from the recipient's side.

## Private-image access (optional)

If you made the images private, your recipient needs to authenticate before pulling. Give them a read-only token.

- **GHCR:** create a GitHub PAT with `read:packages`, scope it to your org/user. Recipient runs `docker login ghcr.io -u <their-username> -p <token>` once.
- **Docker Hub:** add the recipient's Docker Hub username as a collaborator on the private repo.

## Future automation

Once you're comfortable, move the build/push into a GitHub Action triggered on git tags. The Action runs on GitHub's runners (not your Mac) and pushes automatically. Skeleton:

```yaml
# .github/workflows/release.yml
name: Release
on:
  push:
    tags: ['v*']
jobs:
  build:
    runs-on: ubuntu-latest
    permissions: { contents: read, packages: write }
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v5
        with:
          context: ./backend
          push: true
          tags: |
            ghcr.io/${{ github.repository_owner }}/exampractice-backend:${{ github.ref_name }}
            ghcr.io/${{ github.repository_owner }}/exampractice-backend:latest
      - uses: docker/build-push-action@v5
        with:
          context: ./frontend
          push: true
          tags: |
            ghcr.io/${{ github.repository_owner }}/exampractice-frontend:${{ github.ref_name }}
            ghcr.io/${{ github.repository_owner }}/exampractice-frontend:latest
```

Then: `git tag v1.2 && git push origin v1.2` triggers a release.

---

## Summary

- Keep developing in this repo as usual.
- When a release is ready: `./release.sh <version>`.
- Send recipients the two files (`docker-compose.release.yml` + `.env.example`) + the `INSTALL.md` instructions.
- They never see the source code. They get updates by `docker compose pull`.
