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
30. [Sub-categories (parent/child)](#sub-categories-parentchild)
31. [Exam date countdown](#exam-date-countdown)
32. [Image attachments on questions](#image-attachments-on-questions)
33. [Markdown & math rendering](#markdown--math-rendering)
34. [Difficulty rating per question](#difficulty-rating-per-question)
35. [Report a question](#report-a-question)
36. [CSV bulk import](#csv-bulk-import)
37. [Study activity heatmap](#study-activity-heatmap)
38. [Per-question mistake stats](#per-question-mistake-stats)
39. [Favorites practice flashcards](#favorites-practice-flashcards)
40. [Flexible question length picker](#flexible-question-length-picker)
41. [Auto-focus during exams](#auto-focus-during-exams)
42. [Three-state favorites filter](#three-state-favorites-filter)
43. [Geography challenge](#geography-challenge)
44. [Question Analytics page](#question-analytics-page)
45. [New category creation](#new-category-creation)
46. [Image upload for questions](#image-upload-for-questions)
47. [Image carousel (multi-image questions)](#image-carousel-multi-image-questions)
48. [Retry wrong at end of session](#retry-wrong-at-end-of-session)
49. [Retry most-wronged (per category + across all)](#retry-most-wronged-per-category--across-all)
50. [Stay-in-place after saving a question](#stay-in-place-after-saving-a-question)
51. [Sort by recently edited](#sort-by-recently-edited)
52. [Floating scroll-to-top button](#floating-scroll-to-top-button)
53. [Geography: 3 difficulty modes (Study / Practice / Exam)](#geography-3-difficulty-modes-study--practice--exam)
54. [Geography: zoom controls + fullscreen mode](#geography-zoom-controls--fullscreen-mode)
55. [Geography: floating prompt in fullscreen](#geography-floating-prompt-in-fullscreen)
56. [Deployment & distribution](#deployment--distribution)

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

## Sub-categories (parent/child)

Categories can nest. Each category has an optional `parent_id` that points to another category.

### What it does
- Organize complex subjects into a tree — e.g. **Biology → Cellular → Mitochondria**
- The Categories page renders roots at top level; children are indented beneath their parent with a dashed left border, recursing to any depth
- Favorites still pin to the top within each level
- Set or change the parent from a category's Manage page (edit → "Parent category" dropdown)

### Safety
- A category can't be its own parent
- Circular hierarchies are rejected (walk-up ancestry check on save)
- Deleting a parent sets children's `parent_id` to NULL (they become roots), preserving them

---

## Exam date countdown

Set a target exam date on any category to see days-remaining right on its card.

### What it does
- `🗓 42 days left` chip appears on cards that have an exam date
- Color-coded by proximity: indigo (default), amber at ≤30 days, **red + pulse animation** at ≤7 days
- `🚨 Exam today` on the day itself
- `⏳ Exam passed` for past dates (so you remember to clear or reset)
- Server computes `daysToExam`; the UI just renders it

### Where to set it
Manage page → edit category → **🗓 Exam date** field. Leave blank to disable.

---

## Image attachments on questions

Every question can carry an image URL rendered inline during exams.

### What it does
- Diagrams, anatomy illustrations, chemistry structures, map excerpts — add a URL and it renders below the question text
- Supported in both practice and actual exam modes
- Added via Manage → edit question → **Image URL** field
- Backed by the `image_url` column that has existed since V3

### Caveats
- URL only right now — no file upload yet. Host your image elsewhere (Imgur, your own CDN, etc.) and paste the URL
- `question_choices` also supports `image_url` on individual choices

---

## Markdown & math rendering

Question text and explanations render as **markdown with inline math**.

### What it supports
- Standard markdown: `**bold**`, `*italic*`, `` `code` ``, ```` ```code blocks``` ```` , lists, links
- **Inline math**: `$E = mc^2$`
- **Block math**: `$$\int_0^\pi \sin(x)\,dx = 2$$`
- Rendered via [marked](https://marked.js.org/) + [KaTeX](https://katex.org/)

### Where it applies
- Question text during exams
- Explanation block in the answer feedback
- (Flashcards and other views fall back to plain text today)

### Safety
- Output goes through Angular's built-in HTML sanitizer — scripts stripped, safe tags only

---

## Difficulty rating per question

Tag each question as EASY / MEDIUM / HARD or leave unset.

### What it shows
- Colored chip in the exam view: 🟢 Easy, 🟡 Medium, 🔴 Hard
- Set from Manage → edit question → **Difficulty** dropdown
- Default is unset (no chip shown)

### Future hook
- The field exists in the DB and DTO; future features (filtered practice, "drill only HARD questions") can use it without more schema work

---

## Report a question

Flag questions with errors mid-exam. Admin (your future-self) reviews and resolves.

### What it does
- `🚩` button beside each question during exams
- Prompts for a reason: `TYPO`, `WRONG_ANSWER`, `UNCLEAR`, `OUTDATED`, `OTHER` + optional details
- Saves a `question_reports` row tied to the user + question
- Toast confirms submission — exam flow is not interrupted

### Reports page (`/reports`)
- Lists all open (unresolved) reports newest first
- Each card shows: reason, question text, optional details, category, timestamp
- Actions: **Edit question →** (jumps to Manage) and **Mark resolved**
- Resolving fills in `resolved = true` + `resolved_at` so the row is preserved for audit

### Where to find it
- `🚩` icon in the main nav
- Reports also appear per-user — each user sees only their own reports when listed via the user-scoped endpoint

---

## CSV bulk import

Add many questions at once from a CSV file.

### Supported types
- `MULTIPLE_CHOICE`, `MULTI_SELECT`, `TRUE_FALSE`, `IDENTIFICATION`, `ENUMERATION`
- CLOZE, ORDERING, MATCHING are intentionally not CSV-importable — too structured for a flat row; use the Manage UI for those

### Column schema
Header row required (case-insensitive). Required: `type`, `question`. Optional: `correct_answer`, `choices`, `explanation`, `hint`, `difficulty`, `points`, `scoring_mode`, `image_url`.

### Quick cheatsheet
- Choices: pipe-separated. Prefix correct ones with `*` — e.g. `"Paris|*London|Rome|Madrid"`
- Enumeration answers: pipe-separated items in `correct_answer` — e.g. `"Red|Yellow|Blue"`
- True/False: `TRUE` or `FALSE` in `correct_answer`
- Difficulty: `EASY` / `MEDIUM` / `HARD`
- Scoring mode: `BINARY` / `PARTIAL` / `RIGHT_MINUS_WRONG`

### How to use
Open `/import-csv` → pick a target category → upload a `.csv` file or paste CSV text (there's a "Use example" button) → Import. Result panel shows how many rows read, how many questions created, and a per-row error list for anything that failed.

---

## Study activity heatmap

GitHub-style grid of your study minutes across the last 6 months.

### What it shows
- 26-week × 7-day grid of cells
- Color intensity scales with minutes studied that day:
  - transparent (0 min) → light green (<10) → brighter (<25) → stronger (<60) → fully saturated (60+)
- Hover any cell for the exact date + minutes
- Summary line above: `152 min across 23 day(s) in the last 6 months`

### Where
On the Stats page, above the KPI tiles.

### Data source
Powered by `GET /api/streak/heatmap?days=180`, which reads from the existing `user_activity_days` table (same source as the daily streak).

---

## Per-question mistake stats

Track which questions keep tripping you up — across every exam mode.

### Where it appears

- **Manage page** — per-question badge: `⚠ 3/5 missed`, color-coded by severity (red ≥60%, amber 30–60%, green <30%). Only shown for questions you've answered before.
- **Exam feedback** — after submitting any answer: `📊 You've seen this 5× before · missed 3 of them`. Turns red when the historic miss rate ≥ 50%.
- **Flashcard back face** — small chip under the explanation: `📊 Seen 5× before · missed 3`. Red when you've missed it ≥ 50% of the time.

### Counts from all exam modes
The aggregate is keyed on `(user, question)` with no filter on session mode — practice, actual, favorites-only, retake-missed, and random-mix all contribute to the same counter.

### Definition of "wrong"
`points_earned < points_possible` — so partial-credit answers count as "wrong" too (full credit is the only "correct"). This is consistent across all badge locations.

---

## Favorites practice flashcards

Study only your ⭐-flagged questions in flashcard mode.

### Where
Categories page → each card with at least one starred question shows a `🎴⭐` button beside the normal `🎴` button → opens the flashcard deck with `?favorites=1`.

### Effect
Only the category's favorited questions make it into the deck. Header reads `🎴 CategoryName ⭐ Favorites`. Falls back to a clear message if there are no favorites to show.

---

## Flexible question length picker

Replaces the fixed dropdown with preset chips + a free-form number input.

### Behavior
- **Preset chips**: 5 · 10 · 20 · 50 · All — click to select
- **Custom input** beside them accepts any integer 1 to the category's total question count
- Server-safe clamping: `Math.min(Math.max(1, floor), questionCount)`
- Typing a custom number deselects any preset chip; selecting a preset clears the custom input

### Where
Every category card on the Categories page.

---

## Auto-focus during exams

The input field receives focus automatically on every new question.

### Scope
- Applies to IDENTIFICATION (input), ENUMERATION (textarea), and CLOZE (first blank input)
- Does NOT apply to MULTIPLE_CHOICE / MULTI_SELECT / TRUE_FALSE / MATCHING / ORDERING — those use keyboard shortcuts (`1-9`, `T`/`F`) already
- Re-focuses on question change but NOT after submitting, so your Submit → Enter → Next flow works cleanly

### Implementation
Angular `effect()` that watches `currentQuestion()` and runs `focusCurrentInput()` on each transition via `queueMicrotask`.

---

## Three-state favorites filter

Manage page's favorites filter now has three positions, not two.

### Pill group
- **All** — every question in the category
- **★ Favorites** — only starred questions
- **☆ Non-favorites** — only un-starred questions

### Composes with search
The free-text search box filters within whatever favorites-filter is active.

---

## Geography challenge

Test your knowledge of world countries with an interactive map or rotating globe.

### Game modes
- **✏️ Name this country** — a country is highlighted in blue; type its name
- **🎯 Find this country** — a country name is shown; click it on the map

### Map styles
- **🗺 Flat map** — standard equirectangular projection, the whole world at once
- **🌐 Rotating globe** — orthographic projection; drag to spin, auto-rotates to the current country during play

### Regions
- 🌍 World · 🇪🇺 Europe · 🇯🇵 Asia · 🇿🇦 Africa · 🇺🇸 Americas · 🇦🇺 Oceania
- Picking a region limits the deck to that continent's countries

### Fuzzy name matching
Normalized against: case, accents, punctuation, leading "the ". Country-specific aliases are accepted:
- USA / US / America → United States
- UK / Britain / Great Britain / England → United Kingdom
- Czechia ↔ Czech Republic
- Burma ↔ Myanmar
- Holland → Netherlands
- Ivory Coast ↔ Côte d'Ivoire
- Swaziland → Eswatini
- NZ → New Zealand
- …and more per country

### Scoring
- Live HUD during play: ✓ correct, ✗ wrong, progress, running accuracy %
- Final score saved to `geography_scores` table
- Skip-forward option counts as wrong + reveals the answer
- Correct countries stay green on the map; wrong ones stay red — so you can see your pattern

### Data source
- World map: [`world-atlas@2/countries-110m.json`](https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json), loaded at page open (~100KB, cached by the CDN)
- Rendered with [d3-geo](https://github.com/d3/d3-geo) + [topojson-client](https://github.com/topojson/topojson-client) — SVG path generation, no WebGL dependency
- [d3-drag](https://github.com/d3/d3-drag) for globe rotation
- Country metadata (names, aliases, regions) is bundled statically in the frontend

### Where to find it
Main nav → **🌍 Geography**, or visit `/geography`.

---

## Question Analytics page

Bird's-eye view of every question's performance in a category.

### What it shows
A sortable, filterable table of every question in the selected category, columns:

- `#` — row position
- `Question` — truncated text (160 chars max)
- `Type` — icon (🔘 MC, ☑️ Multi-select, ✅ True/False, ✏️ ID, 📋 Enumeration, 🔗 Matching, 🧩 Cloze, 🔢 Ordering)
- `Difficulty` — color-coded chip (🟢 Easy, 🟡 Medium, 🔴 Hard, or `—` for unset)
- `⭐` — favorite marker
- `Answered` — total times you've answered this question across all exam modes
- `Correct` — times you got it fully right
- `Accuracy` — visual progress bar colored by severity: green ≥80%, amber 50-80%, red <50%
- `Last practiced` — relative time (`5m ago`, `3d ago`, `2mo ago`, `—` if never)

### Summary tiles
Above the table: questions shown, ever answered, never answered, total answers, overall accuracy. Reflects whatever filters are applied.

### Filters
- **Category** dropdown — pick which category to analyze
- **Difficulty** pill group — ALL / Easy / Medium / Hard / Unset
- **Favorites** pill group — All / ★ Favorites / ☆ Non-favorites
- **Minimum times answered** — hide untouched questions

### Sorting
Click any sortable column header to sort by it:
- `#` (original order)
- Difficulty
- ⭐ Favorite
- Answered count
- Accuracy
- Last practiced

Second click reverses direction.

### Interaction
- Click any row → jumps to the question in **Manage** for that category
- Responsive: on narrow screens the table collapses to one-question-per-block

### Endpoint
`GET /api/categories/{id}/question-analytics` — returns one `QuestionAnalyticsDto` per question in the category, including unanswered ones. Underlying query joins `exam_answers` → `exam_sessions` → `questions`, aggregated by question id, with `MAX(answered_at)` for the last-practiced timestamp.

### Where
Main nav → **📊 Q-stats**, or visit `/question-analytics`.

---

## New category creation

Create a fresh empty category straight from the Categories page.

### What it does
- **➕ New category** button at the top of the Categories page
- Opens a modal with: name (required), description, parent category (for nesting), time limit (minutes), exam date
- On submit → `POST /api/categories` creates it → you're taken straight to its Manage page to add questions
- Server-side validation: unique name, parent-exists check
- Toast + inline error for conflicts

### Where
Nav → Categories → **➕ New category** button (top-right)

---

## Image upload for questions

Upload images directly from your computer — no external hosting needed.

### Backend
- `POST /api/uploads/image` accepts a multipart file
- Stored in the `uploads_data` Docker volume (persistent across rebuilds)
- Served statically from `/uploads/**` (public, no auth needed so `<img>` tags work)
- Random UUID filename + original extension
- Validations:
  - Max size: 8 MB per image
  - Allowed types: JPEG, PNG, WebP, GIF, SVG
  - Multipart request cap: 10 MB total

### Where to use it
In the Manage form's Question images section (see next feature). Pick one or many files from your computer; each uploads and appends to the question's image list.

### Volume
`uploads_data` named volume defined in `docker-compose.yml`. Persists across container restarts. To wipe uploads: `docker compose down -v`.

---

## Image carousel (multi-image questions)

A question can now have **multiple images** displayed as a rotating carousel during exams.

### Data model
- New `question_images` table (V14): `(id, question_id, url, display_order, caption)`
- Legacy `questions.image_url` column kept for back-compat — used only when `question_images` is empty

### Managing images (Manage page)
When editing a question:
- **"Question images (optional — multiple = carousel)"** section shows an ordered list of existing images
- Each row: thumbnail preview, editable URL, up/down reorder arrows, remove button
- **Upload one or many files** via the file picker — each one is uploaded and appended
- **Add URL row** button for externally-hosted images
- Reorder: ▲ / ▼ arrows
- Remove: ✕
- Blank URLs are stripped on save

### During exams (carousel)
When a question has images:
- 1 image → shown as a plain figure, no carousel chrome
- 2+ images → **rotating carousel** with:
  - ‹ and › navigation buttons
  - Dot indicators you can click to jump
  - `N / M` count badge in the top-right
  - **← / → arrow keys** when the carousel is focused
  - Smooth fade transition between images

### Component
`<app-image-carousel [images]="urls" alt="..." [maxHeight]="360">` is a reusable standalone component — plug in any image list.

---

## Retry wrong at end of session

Any practice or actual-mode exam that finishes with wrong answers shows a prominent retry button.

### How it works
- End-of-session results screen → **🔁 Retry wrong (N)** button appears when at least one question was not fully correct
- Click → starts a **new PRACTICE session with only the missed questions**
- "Wrong" is defined the same way as per-question mistake stats: `pointsEarned < pointsPossible` — so partial credit counts as wrong-to-retry
- No navigation hop — the exam component swaps the session in place, preserving flow

### Covers every exam mode
Works after regular Practice, ⭐ Favorites practice, 🎲 Random mix, 🔥 Most-wronged, and 🔁 Retake sessions from history.

---

## Retry most-wronged (per category + across all)

Historical mistake data now drives retry sessions, surfacing your worst performers.

### Per category
Three entry points:
1. **🔥 button on each category card** (Categories page) — click to start a practice with your 20 most-missed questions in that category
2. **🔥 Retry most-wronged in {{ CategoryName }}** button at the end of any exam in that category
3. Backend endpoint: `GET /api/categories/{id}/most-wronged?limit=20`

### Across all categories
- **🔥 Hardest across all** button in the Categories page head actions
- Backend endpoint: `GET /api/questions/most-wronged?limit=20`

### Query logic
- `HAVING COUNT(*) >= 1` — only questions actually attempted
- `ORDER BY` **miss rate DESC** then **attempt count DESC** (tiebreaker favors questions you've seen more — more confident it's a real pattern)
- `LIMIT` clamped server-side to 1..200 for safety
- "Wrong" matches the project-wide definition: `points_earned < points_possible`

### Empty states
- Category with no history → toast: *"No mistakes recorded yet in this category — practice it first."*
- No history anywhere → toast: *"No mistakes recorded yet — practice a bit first."*

---

## Stay-in-place after saving a question

Editing no longer kicks you back to the top of a long category.

### What changed
- Each question row now carries a DOM id (`id="q-123"`)
- `QuestionService.listByCategory` uses `findByCategoryIdOrderByIdAsc` — stable ordering (was non-deterministic physical row order before, which is why Postgres would "move" the edited row to the end)
- After save, the list reloads, then the saved question's row is scrolled into view (`behavior: 'smooth'`, `block: 'center'`)
- A **green highlight flash** on the row (1.8s) so your eye finds the one that just saved

### Works for both paths
- **Edit** → save → smooth-scroll back to that row + flash
- **Create** → save → smooth-scroll to the newly-added row + flash

---

## Sort by recently edited

New sort control in the Manage page.

### Options (pill group)
- **📋 Original** — insertion order (default; stable `ORDER BY id ASC`)
- **🕐 Recently edited** — newest-edited first

### Schema
- **V15 migration** → `questions.updated_at` column (backfilled from `created_at`)
- `@PreUpdate` hook auto-sets it on every save (points earned + favorite flips + text edits all update it)
- `updatedAt` surfaced in `QuestionDetailDto`

### Composition
Sort composes with the three-state favorites filter and the search box — switch sort order without losing the other filters.

---

## Floating scroll-to-top button

Reusable fixed-position FAB.

### Behavior
- Fixed bottom-right corner, 400px scroll threshold to appear
- **Fade-in + springy bounce** entrance animation
- Click → smooth `window.scrollTo({ top: 0, behavior: 'smooth' })`
- Hover: lifts with deeper shadow
- Active press: squish feedback
- Responsive: smaller on narrow screens

### Where
Mounted globally in `app.component.html` — appears on every page (Categories, Manage, Q-stats, History, Geography, etc.)

---

## Geography: 3 difficulty modes (Study / Practice / Exam)

New Difficulty row at the top of the Geography setup card.

### 📚 Study mode
- No quiz, no scoring
- **All country names rendered as labels** at each country's centroid
- Labels pan/zoom with the map (inside the countries group)
- Click any country → toast shows its name
- Hides the Game Mode row (not applicable)
- On the globe, labels only render for the visible hemisphere

### ✏️ Practice mode (default)
- Normal game loop
- **Can skip** questions (counts as wrong)
- Wrong answers **reveal the correct country name** briefly
- HUD chip reads "✏️ Practice"

### 🎯 Actual exam mode
- No skip button (hidden entirely)
- Wrong answers do NOT reveal the correct country
- Pulsing red HUD chip
- You only see which ones you missed at the end (via red/green map coloring)

---

## Geography: zoom controls + fullscreen mode

### Zoom controls
- **Flat map**: `+` / `−` / `Reset` buttons (top-right), mouse-wheel zoom, drag to pan
- **Globe**: `+` / `−` / `Reset` buttons (top-right), mouse-wheel zoom, drag to rotate
- Globe zoom affects **both** the projection scale AND the ocean circle radius — the whole globe grows/shrinks as one unit (was a bug where only countries scaled)
- Projection scale is backed by a signal → persists across rebuilds; previously it was being silently reset on every render

### Fullscreen mode
- **⛶ button** in top-left corner of the SVG (theme-aware styling: translucent white with accent-color border/icon)
- Click → map container enters fullscreen via `requestFullscreen()`
- Shows **⛌** to exit; Esc also exits
- Zoom, drag, mouse wheel, and all buttons keep working
- Interaction handlers re-attach after the browser rearranges the DOM
- Works on both flat and globe modes

---

## Geography: floating prompt in fullscreen

In fullscreen, a compact floating overlay keeps the game-state visible on the map.

### What it shows
- **FIND_THIS mode**: current target country name + score chips + Skip (if allowed)
- **NAME_THIS mode**: prompt label + text input + Submit + Skip (if allowed)
- Reveal note after wrong answers (in Practice difficulty)
- Glassy white background with backdrop-blur so it reads over any country color

### When it renders
Only in fullscreen. Normal view shows the regular prompt below the map. Both share the same Angular signals → the typed text and submit state stay in sync.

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

- Flyway migrations (now at V15) run automatically on backend startup
- Existing data preserved across versions; migrations backfill as needed
- Old exam history survives schema changes (e.g., per-answer points snapshot was added in V5 with sensible defaults for pre-existing rows)

---

## Data model snapshot

- `users` — accounts
- `categories` — top-level groupings, optional timer + favorite flag; now also `parent_id` (sub-categories) and `exam_date` (countdown)
- `questions` — belongs to one category; carries type, points, scoring mode, hint, image, favorite, notes, and `difficulty` (EASY/MEDIUM/HARD or NULL)
- `question_choices` — for MC / MULTI_SELECT; supports per-choice image
- `question_accepted_answers` — for ID (spellings), ENUMERATION/ORDERING (items), TRUE_FALSE (one row), CLOZE (per-blank spellings via `blank_index`)
- `question_match_pairs` — for MATCHING
- `question_reports` — user-submitted reports (reason, details, resolved flag)
- `exam_sessions` — per exam, scoped to one user + category
- `exam_answers` — one per submitted answer with per-question point snapshot
- `user_activity_days` — streak + study-minute tracking (feeds the heatmap)
- `geography_scores` — rounds of the Geography Challenge (mode, region, view, score, duration)
- `question_images` — carousel images per question (url, display_order, optional caption)
- `questions.updated_at` (added in V15) — last-edit timestamp; drives the "🕐 Recently edited" sort

See [`DESIGN.md`](./DESIGN.md) for column-level details.
