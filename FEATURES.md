# Features

A complete reference for every feature the app currently supports.
For architecture + data model see [`DESIGN.md`](./DESIGN.md); for endpoints
see [`API.md`](./API.md); for the shippable-without-source distribution
flow see [`DISTRIBUTION.md`](./DISTRIBUTION.md).

---

## Table of contents

1. [Accounts & auth](#accounts--auth)
2. [Themes & visual design](#themes--visual-design)
3. [Categories](#categories)
4. [Question types](#question-types)
5. [Per-question settings](#per-question-settings)
6. [Scoring modes](#scoring-modes)
7. [Exam modes](#exam-modes)
8. [Timer](#timer)
9. [Favorites & flagging](#favorites--flagging)
10. [Retake what you missed](#retake-what-you-missed)
11. [Flashcard mode](#flashcard-mode)
12. [Random mix exam](#random-mix-exam)
13. [Managing questions](#managing-questions)
14. [Private notes per question](#private-notes-per-question)
16. [Import / export](#import--export)
17. [PDF export](#pdf-export)
18. [Duplicate a category](#duplicate-a-category)
19. [Statistics](#statistics)
20. [Daily study streak](#daily-study-streak)
21. [Study-time tracking](#study-time-tracking)
22. [Exam-time productivity](#exam-time-productivity)
23. [Side-panel question navigation](#side-panel-question-navigation)
24. [Preview mode in the editor](#preview-mode-in-the-editor)
25. [Text-to-speech](#text-to-speech)
26. [Toast notifications](#toast-notifications)
27. [Keyboard shortcuts](#keyboard-shortcuts)
28. [Auto-save & resume](#auto-save--resume)
29. [Animations](#animations)
30. [Deployment & distribution](#deployment--distribution)

---

## Accounts & auth

- **Register / login** with username, email, password
- Passwords stored as bcrypt hashes
- JWT auth (24h lifetime; `JWT_EXPIRATION_MS` env override)
- Explicit 401 vs 403 response codes — missing/invalid token redirects to login, "forbidden" actions surface as inline errors instead
- Auto-logout on 401 across the app
- Multi-user: each user's history, streak, and favorites are isolated

---

## Themes & visual design

Three built-in themes, switchable from the ☀️🌙🌌 pill in the top-right of every page. The choice persists to `localStorage`; first-run defaults to the OS's `prefers-color-scheme`.

- **Light** — classic white cards on soft grey
- **Dark** — slate/navy palette tuned for low-light work
- **Galaxy** — deep-space background with twinkling stars, translucent glass cards, aurora gradients; cards float over a starfield

Every component reads from CSS custom properties (e.g. `--bg-card`, `--accent`, `--text-muted`), so themes apply globally with no per-component overrides. Switching themes smoothly cross-fades the background and text colors instead of snapping.

---

## Categories

### Core

- Top-level grouping for questions
- Created on-demand during JSON import — no need to pre-create
- Full CRUD via the Manage page
- Optional description + optional per-category timer
- Automatic question count + count of ⭐ flagged questions

### Organization on the Categories page

- **Search** — live-filter by name and description
- **Favorite categories** pin to a dedicated **⭐ Favorites** section at the top
- Everything else falls into **All categories** below
- Section layout preserved through search filtering
- Favorite categories visually distinguished by accent border + soft halo

### Per-category actions

Each category card offers:
- `Practice` — try the category without persisting a session
- `Take exam` — actual-mode exam that records to history
- `🎴` — study as flashcards
- `⭐` — practice-only exam over flagged questions (shown when count > 0)
- `⚙︎` — manage questions in this category
- `⬇` — export as JSON

### Top-of-page actions

- `⭐ Review all flagged (N)` — cross-category practice exam over every flagged question in the account (shown when total flagged > 0)

### Admin actions on each category (Manage page)

- Rename + set/clear timer
- Mark as favorite
- Duplicate — makes a `(copy)` of the whole category including questions, choices, hints, points, scoring modes
- Export as JSON (import-compatible round-trip)
- Export as PDF (questions-only or with-answer-key)
- Delete

---

## Question types

Eight types supported. All types support optional image, hint, points, scoring mode, and the favorite flag.

| Type | Description |
|---|---|
| `IDENTIFICATION` | Short free-text answer. Multiple accepted spellings; lenient matching (case / whitespace / punctuation / diacritic insensitive) |
| `MULTIPLE_CHOICE` | One correct option among many. Choices shuffled per exam |
| `TRUE_FALSE` | Binary question |
| `ENUMERATION` | User lists N items. Order doesn't matter. Feedback shows which were right / missed / extra |
| `MULTI_SELECT` | Check all that apply. Set-equality against correct choices |
| `MATCHING` | Drag-and-drop left items onto their right partners. Both columns independently shuffled |
| `CLOZE` | Fill in one or more blanks (`___` in the text). Each blank has its own accepted-spelling list |
| `ORDERING` | Put items into correct sequence. Shuffled display, drag-to-reorder |

---

## Per-question settings

- **Image** — URL shown with the question. MC/MULTI_SELECT choices can also carry per-choice images
- **Hint** — optional text shown with the prompt. Useful for IDENTIFICATION patterns (`_ _ _`, `"Starts with S"`)
- **Explanation** — shown after answering. Rich teaching moment
- **Points** — decimal weight (default 1.0). Harder questions can be worth more
- **Scoring mode** — controls partial credit (see below)
- **Favorite** — flag for later review

---

## Scoring modes

For every question, pick how partial credit is awarded.

| Mode | Formula | Default for |
|---|---|---|
| `BINARY` | Full points iff 100% right, else 0 | Single-answer types (ID, MC, T/F) |
| `PARTIAL` | `(correct / total) × points` | ENUMERATION, MATCHING, CLOZE, ORDERING |
| `RIGHT_MINUS_WRONG` | `max(0, (correct − wrong) / total) × points` | Opt-in — SAT-style, discourages guessing |

Decimals supported throughout. All scoring rounds to 2 decimal places (HALF_UP). Per-question `points` is **snapshotted at answer time** on `exam_answers.points_possible`, so changing a question's value later doesn't rewrite history.

---

## Exam modes

- **`PRACTICE`** — questions served and graded with full feedback; nothing persists
- **`ACTUAL`** — session row created; each answer logged; score tracked; appears in history

### Configurable exam length

The Categories card offers 5 / 10 / 20 / 50 / All. Omit the limit on the API and you get the entire category, shuffled.

### Shuffling

- Question order randomized per start
- MC / MULTI_SELECT choices shuffled per question
- MATCHING: both left and right columns shuffled independently
- ORDERING: items shuffled for presentation; grading compares final position to the stored correct position

---

## Timer

### Per-category time limit

- Set `timeLimitMinutes` on any category (either via the Manage page or in the import JSON)
- Applies only to **actual-mode** exams; practice is never timed
- Live countdown shown top-right of the exam page
- Badge turns amber + pulses in the last 60 seconds
- On 0, the exam auto-submits locally
- **Server-side enforcement**: `expires_at` stored on the session; any submit more than 3s past the deadline is refused (409) and the session is marked time-expired. Closing the tab doesn't buy extra time
- The results page explicitly notes "Time was up — remaining questions were left unanswered"

---

## Favorites & flagging

### Question favorites (⭐)

Each question can be starred — a per-user, per-question flag. Three places to toggle:

- A ★ button on each row in the Manage page
- A ★ in the exam-page header (during both practice and actual exams)
- Bulk-op toolbar when you've selected multiple questions in Manage

### Category favorites

Pin a category to the top of the Categories page via the ★ in the card header. Visual halo marks pinned categories.

### Flow

- Flag anything you want to come back to during or after an exam
- Click **⭐** on a category card for a flagged-only drill (within one category)
- Click **⭐ Review all flagged** at the top of Categories for a cross-category drill — the classic spaced-review loop without any schema complexity

---

## Retake what you missed

### 🔁 Retake missed (N)

On the History detail page, a button labeled with the exact count of your incorrect-or-partial answers. Click it:

- Starts a fresh **practice** exam with only those questions
- Shuffled order, re-shuffled choices
- Original history session stays intact as the record of your first attempt
- Deleted questions are silently skipped — the retake uses whatever's still in the bank

### Combined with flagging

A natural workflow: finish an exam → star the ones you want to drill → retake missed → the stars and the retake overlap but complement. Favorites are durable; retake is per-session.

---

## Flashcard mode

Route: `/flashcards/:categoryId`. Click the **🎴** button on any category card.

- Classic front/back flip card with 3D rotateY animation
- **Front**: question text + hint + choice preview (if MC/MULTI_SELECT) — no answer giveaway
- **Back**: formatted answer per question type + explanation
- Self-grade buttons: **✓ Easy**, **⚠ Hard**, **Skip**
- No scoring, no timer, no history — pure recall practice
- Deck shuffles on open and on restart
- End screen shows your Easy/Hard/Skipped tallies

Faster than a full exam for memorization; especially good for IDENTIFICATION, CLOZE, and ENUMERATION decks.

---

## Random mix exam

The **🎲 Random mix** button in the Categories page header starts a 10-question practice exam that pulls randomly from every category in your account.

- Always practice mode — no session persisted (cross-category sessions don't fit the per-category history model)
- Works alongside the existing **⭐ Review all flagged** button; they complement:
  - *Random mix* = spread across everything you own, favorited or not
  - *Review all flagged* = only the ones you starred
- Category label on the exam header reads `🎲 Random mix (all categories)`
- Great for retention drills or "spin the wheel" review before a test

---

## Managing questions

### Manage page per category

- **Inline editor** — click Edit on any row and the editor opens *directly beneath* that row, no scroll-to-top
- **Numbered rows** — tracked by index, re-numbered when filtered
- **Question-type badges** with distinct colors per type

### Search

- Search box filters by question text, canonical answer, accepted spellings, choice text, match-pair text
- Case-insensitive
- Result count shown; one-click clear

### Bulk operations

- Checkbox per row + "Select all visible"
- Selected-count pill
- Bulk toolbar: **★ Favorite / ☆ Unfavorite**, **Set points…**, **Set scoring…**, **Delete selected**, **Cancel**
- Bulk delete respects FK constraints — questions referenced in past exams return a helpful error message

### Favorites in Manage

Click the ★ beside any row to flag/unflag.

---

## Private notes per question

Separate from the public `explanation`, each question has a **Private notes** field — a textarea in the Manage editor labeled explicitly *"only you see these; not shown in exams"*.

- Written in Manage → Add/Edit question → Private notes textarea
- Shown as a `📝 <note>` line on the Manage question row
- Also included on `AnsweredQuestionDto` so they can surface after answering if the UI wants to show them
- Classic uses: mnemonics, your own common-mistake tracking, pointers to outside material, personal reasoning that doesn't belong in the explanation

---


## Import / export

### Import JSON

`POST /api/import/questions` — one JSON per category:

```json
{
  "category": "Your Category Name",
  "timeLimitMinutes": 20,
  "questions": [
    { "type": "MULTIPLE_CHOICE", "text": "...", "choices": [...] },
    { "type": "IDENTIFICATION",  "text": "...", "answer": ["spelling1", "spelling2"] },
    ...
  ]
}
```

Features:
- All 8 question types supported
- Repeated imports append (don't replace)
- Optional per-question: `points`, `scoringMode`, `imageUrl`, `hint`, `favorite`, `explanation`
- Optional per-choice: `imageUrl`
- Optional per-category: `timeLimitMinutes`
- Atomic: validation failure rolls back the whole batch

### Export JSON

- Per-category: Categories page `⬇` button, or Manage page `⬇ JSON` button
- Produces an import-compatible file
- Default values omitted (`points: 1`, type-default scoring mode) for cleanliness
- Filename auto-slugged from the category name

---

## PDF export

Two modes, both download directly in the browser:

### `📄 PDF (questions)`

- Printable test for students
- Underlined blanks for IDENTIFICATION
- `○ True ○ False` / `□ A. ...` for selection-based types
- `____` beside each item on ORDERING / MATCHING
- Blanks in CLOZE sentences numbered `___(1)___`, `___(2)___`

### `📄 PDF (with answers)`

- Answer key: correct answer filled in
- Explanations shown in italic grey under each question
- CLOZE blanks inlined `[Paris / Lutetia]`
- MATCHING shows the correct pairs + a `1A, 2C, 3B…` index
- ORDERING shows items in correct order

### Shared

- Vector output (selectable, searchable)
- Automatic pagination — pdfmake handles page breaks
- Header on every page: category name
- Footer: today's date on the left, "Page N / M" on the right
- Letter size, sensible margins
- Filename: `<Category>-questions.pdf` or `<Category>-answers.pdf`
- Library is lazy-loaded (~1 MB only when you click)

---

## Duplicate a category

`⎘ Duplicate` button in the Manage page header makes a full copy of the current category with all of its questions.

- New name: `<original> (copy)` — automatically increments to `(copy 2)`, `(copy 3)` if the name is already taken
- Copies: every question, its choices, match pairs, accepted answers (including CLOZE blanks), hint, points, scoring mode, favorite flag, image URL
- Does NOT copy the category timer or the favorite flag of the category itself — it starts fresh
- Lands you on the new category's Manage page immediately so you can start editing

Useful for making variants (`v2`, `experimental`) without starting from scratch, or for duplicating a template bank.

---

## Statistics

Route: `/stats`.

- **KPIs**: total actual sessions · total questions answered · average score %
- **Line chart** — session score % over time, drawn with native SVG (no chart library). Dots have hover tooltips (category · score · date). Line animates from left-to-right on load
- **Per-category breakdown**: sessions · average % · best % · last completed date
- **Cross-session partial credit** respected everywhere — scores reflect `points_earned / points_possible`

---

## Daily study streak

A 🔥 badge in the top nav when your current streak ≥ 1.

- Any exam start (practice or actual) counts as activity for today
- Streak counts contiguous calendar days of activity, walking back from today (or yesterday)
- Badge glows and scales at 7+ days
- Hover tooltip tells you current streak, longest streak, and whether today still needs a study session

Stats endpoint also returns total days studied and whether you studied today.

---

## Study-time tracking

Minute-level tracking of active study time. Every exam or flashcard page ticks a heartbeat once per minute; totals aggregate per day.

- Three tiles on the Stats page: **Studied today**, **This week**, **All time**
- Format: `3h 24m` / `47m` — concise and human
- Minutes stored on `user_activity_days.minutes_studied`
- Heartbeat is coarse (1-minute granularity) — minor undercounts if you leave quickly, but no overcounting

---

## Exam-time productivity

### Progress bar

- Visual bar below the exam header, filling left-to-right as you progress
- Fill color encodes running accuracy:
  - **Green** gradient ≥ 80%
  - **Amber** gradient 50–80%
  - **Red** gradient < 50%
- Smooth width + color transitions

### Feedback

Every submit returns:
- Verdict: ✓ Correct / ⚠ Partial credit / ✗ Incorrect
- Points earned vs possible
- Correct answer displayed
- Explanation (if authored)
- Per-item breakdown for ENUMERATION: `correctItems` / `missedItems` / `extraItems`
- Per-blank breakdown for CLOZE
- Correct order for ORDERING
- Correct pairs for MATCHING
- Correct choice IDs highlighted for MC / MULTI_SELECT

### Visual polish

- Feedback box pops in
- Wrong answers **shake**
- Partial credit gets a soft amber pulse
- 100% score → `tada` wiggle + confetti burst from the top

---

## Side-panel question navigation

A `☰` button in the exam header opens a fixed-right panel showing every question in the current exam as a tile grid.

- Status per tile:
  - **Blue fill** on the question you're currently on
  - **Green border + ✓** on answered-correctly
  - **Red border + ✗** on answered-wrong
  - Plain / grey outline on unanswered
- Click any tile to **jump to that question** — feedback state restores for already-answered ones
- Lets you skip a hard question and come back, or review earlier answers before finishing

---

## Preview mode in the editor

A `👁 Preview` toggle at the top of the Manage editor shows a live preview of what the exam-taker will see.

- Updates live as you type
- Hint displayed if authored
- Type-specific rendering:
  - MC / MULTI_SELECT: hollow bubbles beside each choice
  - IDENTIFICATION: blank line
  - TRUE_FALSE: `○ True · ○ False`
  - CLOZE: sentence with inline `[ ___ ]` slots where blanks are
  - ORDERING: items shuffled with drag handles
  - MATCHING: left items with blank right slots
- Great for CLOZE verification (did I put the `___` in the right place?) and for sanity-checking choice ordering

---

## Text-to-speech

Browser-native TTS via the Web Speech API. Zero network, zero library.

- `🔊` button in the exam header beside the ★ favorite star
- Click once to read the current question aloud; click again (or `⏸` icon) to stop
- Pulses while speaking
- Hidden on browsers that don't support `speechSynthesis` (very rare)
- Uses the default system voice at normal pitch and rate; no user configuration yet

---

## Toast notifications

Non-blocking notifications for errors, successes, warnings, and info — replacing raw browser alerts.

- Appear in the bottom-right, stack vertically
- Four kinds, each color-coded with a matching icon:
  - **info** — blue, ℹ
  - **success** — green, ✓
  - **warning** — amber, ⚠
  - **error** — red, ✗
- Spring animation in, manual × dismiss, auto-dismiss after 2.5–5.5s (longer for errors)
- Themed across light/dark/galaxy

Destructive actions (delete a question / category / session) still use `confirm()` for an explicit "yes I mean it" — not everything should be a toast.

---

## Keyboard shortcuts

Every shortcut respects input focus — typing in a text box never fires an action.

### Exams

| Key | Action |
|---|---|
| `1`-`9` | Pick the Nth choice (MC / MULTI_SELECT) |
| `T` / `F` | True / False |
| `Enter` | Submit answer (or advance when feedback is showing) |
| `→` or `N` | Next question |
| `S` or `*` | Flag / unflag current question |

### Flashcards

| Key | Action |
|---|---|
| `Space` / `Enter` | Flip the card |
| `E` or `1` | Grade as Easy |
| `H` or `2` | Grade as Hard |
| `→` or `N` | Skip |
| `S` | Flag / unflag |

Shown contextually in a `<kbd>` footer bar on the exam page itself.

---

## Auto-save & resume

- Every answer and navigation writes a snapshot of your in-progress exam to `localStorage`
- Snapshot includes: `sessionId`, `currentIndex`, `correctCount`, `pointsEarnedTotal`
- Scoped per category + mode
- On a fresh start of the same category + mode: if a snapshot exists past question 1, prompts **"Resume where you left off?"**
- Finishing the exam clears the snapshot

Means you can close the tab, refresh, or lose your laptop — your progress isn't gone.

---

## Animations

Motion tokens (`--ease-smooth`, `--ease-snappy`, `--duration-fast/base/slow`) and reusable keyframes (`fade-in-up`, `pop-in`, `shake`, `soft-pulse`, `tada`, `confetti-fall`) applied app-wide.

### Highlights

- Category cards and question rows stagger-fade in
- Hover-lifts on cards (translate + shadow bump)
- Pop animations on feedback boxes, star toggles, KPI tiles
- Chart lines draw themselves in on the Stats page
- Confetti burst + `tada` on perfect scores
- Smooth theme cross-fade

### Accessibility

A global `@media (prefers-reduced-motion: reduce)` rule collapses every animation and transition to near-zero for users who've asked for calmer UIs.

---

## Deployment & distribution

### Development

- `docker compose up --build` from the project root runs the whole stack
- Postgres data persists in a named volume; survives `down` (lose with `-v`)
- Hot-reload supported by running backend/frontend natively (see [`README.md`](./README.md))

### Distribution without sharing source

Full guide: [`DISTRIBUTION.md`](./DISTRIBUTION.md).

Short version: build Docker images once, push to GHCR or Docker Hub, give recipients a slim `docker-compose.release.yml` that pulls the pre-built images. They install Docker Desktop, run `docker compose up`, and never see the source.

### Updates

- Flyway migrations (now at V9) run automatically on backend startup
- Existing data preserved across versions; migrations backfill as needed
- Old exam history survives schema changes (e.g., per-answer points snapshot was added in V5 with sensible defaults for pre-existing rows)

---

## Data model snapshot

- `users` — accounts
- `categories` — top-level groupings, optional timer + favorite flag
- `questions` — belongs to one category; carries type, points, scoring mode, hint, image, favorite
- `question_choices` — for MC / MULTI_SELECT
- `question_accepted_answers` — for ID (spellings), ENUMERATION/ORDERING (items), TRUE_FALSE (one row), CLOZE (per-blank spellings via `blank_index`)
- `question_match_pairs` — for MATCHING
- `exam_sessions` — per actual exam, scoped to one user + category
- `exam_answers` — one per submitted answer with per-question point snapshot
- `user_activity_days` — streak tracking

See [`DESIGN.md`](./DESIGN.md) for column-level details.
