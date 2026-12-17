# Updating the App

What to do every time there's a code change. Covers both your side (publishing the update) and your friend's side (pulling it).

---

## TL;DR

**You (after making changes):**
```bash
git add .
git commit -m "describe the change"
git push

# Test locally:
# Ctrl+C in your docker compose terminal, then:
docker compose up --build
```

**Your friend (to get your changes):**
```bash
cd ~/wherever/augmented-intelligence

# Ctrl+C in their docker compose terminal first, then:
git pull
docker compose up --build
```

That's it in the normal case. Read on for edge cases.

---

## Quick reference — what each kind of change needs

| What you changed | Rebuild? | Restart? | Wipe DB? |
|---|---|---|---|
| Backend `.java` file | ✅ `--build` | ✅ | ❌ |
| Frontend `.ts` / `.html` / `.scss` | ✅ `--build` | ✅ | ❌ |
| `pom.xml` (new Java dep) | ✅ `--build` (takes longer) | ✅ | ❌ |
| `package.json` (new npm dep) | ✅ `--build` (takes longer) | ✅ | ❌ |
| New Flyway migration (`V2__…sql`) | ✅ `--build` | ✅ | ❌ (Flyway auto-runs) |
| `docker-compose.yml` edited | ✅ `--build` | ✅ | ❌ |
| `.env.example` (new env var added) | ❌ | ✅ | ❌ (**but see note below**) |
| `README.md` / `.md` docs only | ❌ | ❌ | ❌ |
| JSON files in `samples/` | ❌ | ❌ | ❌ |

> **New env var note:** If you add a new required variable to `.env.example`, your friend must manually add it to their existing `.env` too — it doesn't auto-sync. Tell them explicitly ("add `NEW_VAR=whatever` to your `.env`") so they don't miss it.

---

## Your workflow (publishing a change)

### 1. Make changes locally

Edit code. Test it works by running:

```bash
# In the same terminal as your running stack: Ctrl+C
docker compose up --build
```

Verify at http://localhost:4200 that your change does what you expect.

### 2. Commit and push

```bash
cd ~/Desktop/2026/augmented-intelligence
git status                         # see what changed
git add .                          # stage everything
git commit -m "add shuffle to multiple-choice"   # short, descriptive
git push
```

### 3. Tell your friend

Send them a short message:

> "Pushed an update. Run `git pull && docker compose up --build` to get it."

If it's a breaking change that needs special action (new env var, DB reset, etc.), say so explicitly:

> "Pushed an update. Add `NEW_VAR=whatever` to your `.env`, then run `git pull && docker compose up --build`."

---

## Your friend's workflow (pulling a change)

### 1. Stop the running stack

In their terminal where `docker compose up` is running:

```
Ctrl+C
```

Wait for all three containers to stop (it logs each one).

### 2. Pull the new code

```bash
cd ~/wherever/augmented-intelligence
git pull
```

They'll see a list of files that changed.

### 3. Rebuild and run

```bash
docker compose up --build
```

**Timing:**
- Code-only changes: ~30 sec–2 min rebuild
- New npm or Maven dependencies: 3–5 min (downloads the new deps)
- First-ever run: 5–10 min

Once logs settle and show the three "ready" messages, open http://localhost:4200 again.

---

## Special cases

### You added a new env var

The friend's `.env` doesn't auto-update. You need to tell them:

> "Add `NEW_VAR=your_value` to your `.env` file before running `docker compose up --build`."

They edit `.env` in TextEdit (`open -e .env`), add the line, save.

### You made a database schema change (new Flyway migration)

If you added a `V2__add_tags.sql` (or `V3__…`, etc.) to `backend/src/main/resources/db/migration/`:

- **No special action needed from your friend.** Flyway auto-runs the new migration when the backend starts.
- Their existing data (users, questions, history) is preserved as long as the migration doesn't drop columns/tables.

### Your friend wants a completely fresh start

If something's gone wrong and they just want to nuke the database and start over:

```bash
docker compose down -v
docker compose up --build
```

The `-v` flag deletes the Postgres volume. **All their users, questions, and exam history are gone.** They'll re-register and re-import.

### Switching between major versions / breaking changes

If you ever push a change so large that the DB needs a reset, tell them:

> "This update changes the database schema in a way that isn't backward-compatible. You'll need to wipe your data:
>
> ```bash
> docker compose down -v
> docker compose up --build
> ```"

Try to avoid these. Flyway can handle most schema changes additively.

---

## Troubleshooting

### "Port already in use"

Something's running on 4200, 5432, or 8080. Common culprit: they still have the old stack running in another terminal.

```bash
docker compose down
```

Wait, then `docker compose up --build` again.

### "The containers start but the browser shows a blank page / old UI"

Browser cached the old Angular bundle. Hard refresh:

- **Mac:** `Cmd + Shift + R`
- **Windows:** `Ctrl + Shift + R`

### "Backend starts but the frontend can't reach it"

Usually a stale frontend build. Force a full rebuild:

```bash
docker compose down
docker compose build --no-cache frontend
docker compose up
```

### "`git pull` says there's a conflict"

Means they edited some file locally. Easiest fix:

```bash
git stash              # saves their local changes temporarily
git pull               # gets your updates
git stash pop          # reapplies their changes (may conflict — tell them to not edit files)
```

Prevention: tell your friend not to edit files inside the project directory (except `.env`, which is gitignored so it's safe).

### "I'm lost, nothing works, please help"

Nuclear option — fresh everything:

```bash
# From inside the project folder
docker compose down -v         # remove containers + volume
docker system prune -f         # clean up stale Docker junk
git pull                       # make sure code is latest
docker compose up --build      # rebuild from scratch
```

Then re-register account, re-import questions. ~15 min total.

---

## Cheat sheet to pin somewhere

**Normal update cycle:**

| Who | Command |
|---|---|
| You | `git add . && git commit -m "…" && git push` |
| Friend | `git pull && docker compose up --build` |

**If a new env var was added:**

| Who | Command |
|---|---|
| You | Push + send message |
| Friend | Edit `.env` to add the var, then `git pull && docker compose up --build` |

**If something's broken:**

| Who | Command |
|---|---|
| Friend | `docker compose down -v && docker compose up --build` (wipes data — warn them first) |
