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
56. [Spaced Repetition (SRS, opt-in per category)](#spaced-repetition-srs-opt-in-per-category)
57. [Category-grid density toggle](#category-grid-density-toggle)
58. [Daily goal + progress ring](#daily-goal--progress-ring)
59. [60-second timed drill](#60-second-timed-drill)
60. [Question Bank Health dashboard](#question-bank-health-dashboard)
61. [Daily review pick (automatic playlist)](#daily-review-pick-automatic-playlist)
62. [Per-question countdown timer](#per-question-countdown-timer)
63. [Quick-fire Identification mode](#quick-fire-identification-mode)
64. [QuickFire Analytics (per-category)](#quickfire-analytics-per-category)
65. [Keyboard shortcuts cheatsheet](#keyboard-shortcuts-cheatsheet)
66. [Exam simulation mode](#exam-simulation-mode)
67. [Achievements](#achievements)
68. [Global question search](#global-question-search)
69. [Weekly goal](#weekly-goal)
70. [Study plan generator](#study-plan-generator)
71. [Category mastery indicator](#category-mastery-indicator)
72. [Study report PDF export](#study-report-pdf-export)
74. [Quick-add question](#quick-add-question)
75. [Clipboard image paste](#clipboard-image-paste)
76. [Unfinished exam resume banner](#unfinished-exam-resume-banner)
77. [Leech review](#leech-review)
78. [Interleaved practice mode](#interleaved-practice-mode)
79. [Study-time heatmap](#study-time-heatmap)
80. [Accuracy trends per category](#accuracy-trends-per-category)
81. [Near-duplicate question detection](#near-duplicate-question-detection)
82. [Deployment & distribution](#deployment--distribution)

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

## Spaced Repetition (SRS, opt-in per category)

An opt-in SM-2 scheduler that re-surfaces questions when they're due for review.

### How it works
- **Opt-in per category** — toggled from Manage → edit category → "📅 Enable Spaced Repetition". Default is OFF. Categories without it stay as free-form practice.
- Every answer in an SRS-enabled category feeds the SM-2 algorithm:
  - **Fully correct** → quality 5 (easy)
  - **Partial credit** → quality 3 (hard but recalled)
  - **Fully wrong** → quality 1 (lapse — interval resets)
- The algorithm produces a `next_review_at` timestamp per (user, question). That's when the question becomes "due".

### SM-2 details
- Ease factor starts at 2.5, adjusted by `max(1.3, EF + 0.1 − (5−q)(0.08 + (5−q)·0.02))`
- Intervals: 1 day → 6 days → previous × ease_factor
- A lapse (quality < 3) resets repetitions to 0 and interval to 1 day but keeps the ease factor near its current value

### Where you see due questions
- **Per category card** — a purple pulsing `📅 N` button appears when you have due questions in that category
- **Top of Categories page** — a `📅 Review due (N)` head-action shows the total across all SRS-enabled categories
- Clicking either starts a PRACTICE session with just the due question IDs

### UX guarantees
- Zero overhead for categories without SRS enabled — the algorithm isn't invoked at all
- The hook runs inside `submitAnswer` so it updates in lockstep with your regular answer flow — no separate review ritual needed
- Each review's effect is deterministic from the outcome: no popups or extra buttons to click

### Endpoints
- `GET /api/srs/due/category/{id}` → due question IDs for a category
- `GET /api/srs/due/all` → due IDs across every SRS-enabled category
- `GET /api/srs/due-counts` → `{ categoryId: dueCount }` map (used by Categories page)

### Data model (V16)
- `categories.srs_enabled` — per-category opt-in flag
- `question_srs` — per (user, question) state: `(repetitions, interval_days, ease_factor, next_review_at, last_reviewed_at)`

---

## Category-grid density toggle

New view-density control in the Categories page head actions.

### Three modes
- **▣ Comfortable** (default) — 320px min width, full cards with all details
- **▤ Compact** — 230px min width, condensed padding, hides the per-card length picker
- **⠿ Dense** — 150px min width, mini tiles showing just the name, question count, and primary action

### Persists per user
Choice is stored in `localStorage` under `categoryDensity` — reloading preserves it.

### Works everywhere on the page
Favorites section, root tree, and nested children all honor the density. Tree indentation tightens in Dense mode so sub-categories don't waste horizontal space.

---

## Daily goal + progress ring

A small daily-question target plus a ring that fills as you answer.

### Where
Top of the Categories page — a circular progress ring with `N / goal` live counter.

### How it works
- Default goal is **20 questions/day**
- Any answer in any exam mode (Practice, Actual, Drill, SRS review) counts
- Progress ring fills around the number; reaches 100% → green + ✓ animation
- **Click the ring** to edit your goal (1 to 500)
- Goal stored per user (`users.daily_goal` column)
- Count aggregates all exam_answers since UTC midnight

### Endpoints
- `GET /api/goal/today` → `{ dailyGoal, answeredToday, pctComplete }`
- `PUT /api/goal` — body `{ goal: int }` → returns updated summary

---

## 60-second timed drill

Rapid-fire question mode. How many can you crush in a minute?

### How it works
Nav → **⚡ Drill** → "Start drill". Get:
- **60-second countdown**
- Random mix of Multiple-Choice, True-False, and Identification questions pulled from all your categories
- One question at a time; pick → advance instantly
- Skip option (counts as attempted but not correct)
- Timer bar at the top; last 10 seconds pulse red

### End state
- Final score: correct / attempted
- Saved to `drill_scores` table
- Top 5 best runs shown on the start screen as a target to beat

### Which question types qualify
Only MC/TF/ID — types that can be answered instantly without complex interaction. CLOZE, ORDERING, MATCHING, ENUMERATION are deliberately excluded (too slow for a drill).

### Endpoints
- `POST /api/drill/scores` — save a run
- `GET /api/drill/scores/best` — top 5 runs for the user

---

## Question Bank Health dashboard

Bird's-eye-view of your entire question collection — spot gaps at a glance.

### What it shows
Nav → **🩺 Bank**:
- **Summary tiles**: total categories, total questions, never-attempted count, with-images count
- **Difficulty distribution**: horizontal bars for 🟢 Easy / 🟡 Medium / 🔴 Hard / — Unset
- **⚠️ Categories without any HARD questions** — list with jump links to each category's Manage page
- **📭 Empty categories** — categories with zero questions, also jump-linked

### Why it helps
- Spot categories that need more hard questions
- Find orphaned categories you created and never filled
- See how much of your bank has no images (bulk-add targets)
- Find questions you've added but never practiced

### Endpoint
`GET /api/bank-health` → one `BankHealthDto` with all the aggregated counts and gap lists.

---

## Daily review pick (automatic playlist)

A curated 10-question playlist for every day, mixing what matters for retention.

### Where
Top of the Categories page — **🎯 Daily pick (10)** button.

### What goes in
10 questions picked from these pools (deduplicated, in priority order):
- **3** longest-not-seen (earliest `max(answered_at)`)
- **3** lowest-accuracy (≥2 attempts, worst accuracy first)
- **2** never-answered (random pick)
- **2** recently-created

### Why it's useful when you don't have SRS enabled
SRS requires enabling per-category and some practice runway. Daily pick works on day one with zero setup and covers the same purpose: "what should I practice today?"

### Endpoint
`GET /api/daily-pick?limit=10` → `number[]` question IDs

---

## Per-question countdown timer

Optional per-question time limit for simulating real exam pressure per item.

### How to enable
Manage → Edit category → **⏲ Per-question seconds** → set a value (5–300). Leave blank to disable.

### During exam
- Badge in header: `⏲ Ns` alongside the whole-exam ⏱ timer (if both are set)
- Counts down each question independently; resets when you advance
- **Last 5 seconds** pulse red
- When it hits 0, auto-advances to the next question (counts as unanswered)
- Independent of (and composable with) the per-category whole-exam timer

### Data model (V17)
- `categories.per_question_seconds` column
- Surfaced in `ExamSessionDto.perQuestionSeconds` so the frontend knows the limit per session

---

## Quick-fire Identification mode

Sporcle-style one-page view for IDENTIFICATION-type questions in a category.

### Where
Each category card has a **📝 Quick-fire** button (ghost icon next to the ⭐ / 🎴 / 🔥 buttons). Clicking it opens `/quickfire/{categoryId}`.

### How it works
- Loads every IDENTIFICATION question in the category (shuffled)
- Each row shows: question text + an input field
- **Type your answer** — every keystroke checks against the question's accepted answers
- On a match (case / accents / punctuation ignored), the row **locks ✓ green** and displays the canonical answer
- Automatically **focuses the next pending row** so you keep typing without clicking

### Timer options
Before starting, pick one of:
- **∞ Untimed** — take your time; use "🏳️ Reveal remaining" when you give up
- **⏱ 3 / 5 / 10 / 15 min** — counts down; last 30 seconds pulse red; at 0 all remaining answers reveal

### End states
- **All correct** → auto-finish with toast and "🏁 Perfect run!"
- **Timer expired** → all pending questions reveal their answers
- **Manual reveal** → user hit "🏳️ Reveal remaining (N)"
- Final tile shows `correct / total` and a Try Again button

### UX touches
- **Sticky HUD** at the top of the page: live score, countdown (if timed), reveal button
- **Hint icon (💡)** next to question text when a hint exists — hover to read
- **Just-matched flash animation** on each row as it locks
- **Responsive**: narrow screens stack question + input vertically
- **Reset / Try again** reshuffles the order for a fresh go

### Empty state
If a category has no IDENTIFICATION questions, the page shows a friendly message with a link to Manage that category.

### Session recording (feeds global analytics)
Every QuickFire round silently creates an **ExamSession with `mode = QUICKFIRE`** on Start. From that point:

- Each successful match calls `submitAnswer` with the matched text → scored as fully correct
- Each "Reveal remaining" / timer-expired row calls `submitAnswer` with empty text → scored as wrong

So QuickFire feeds **every** existing analytics surface automatically:
- Per-question mistake stats (the ⚠ badges in Manage, exam-feedback "you've seen this N times before", flashcard back-face)
- Question Analytics page (`/question-analytics`)
- "🔥 Most wronged" retrieval (per category and cross-category)
- Daily goal ring counter
- Daily pick pool (longest-not-seen, lowest-accuracy)
- SRS schedule (if `srs_enabled` on the category)
- Streak / activity heatmap
- Regular History page

Each QuickFire round shows up in regular History too. And the "Retry missed" button on the QuickFire finish screen locally reshuffles the misses for a focused retry (no new session recorded — purely client-side).

Backend fallback: if the recording call fails (network blip), QuickFire still works fully client-side. Matching never stalls on the network.

---

## QuickFire Analytics (per-category)

Dedicated analytics page for the QuickFire mode, isolated from your regular Practice sessions.

### Where
From the QuickFire setup screen → **📊 View my attempts** → lands at `/quickfire/{categoryId}/stats`.

### What it shows

**Summary tiles (top)**:
- 🎯 Rounds played total
- 🏆 Best run (highest accuracy %)
- 📊 Average accuracy across all rounds
- ⚠️ Count of questions with ≥50% miss rate in QuickFire

**📅 Recent rounds** list — clickable row per attempt:
- Score (`N / Total`)
- Accuracy progress bar (color-coded red/amber/green)
- Accuracy %
- ⏱ Duration spent on that attempt
- Relative timestamp ("3h ago")
- **›** chevron → clicking opens the per-session detail (`/history/{sessionId}`) showing every question in that specific attempt, your answer vs. the correct answer, right/wrong markers, and a "Retake missed" button

**🎯 Per-question performance** — every IDENTIFICATION question in the category, sorted worst-first:
- Question text + canonical answer
- Wrong-rate progress bar
- Attempt counts (e.g. `3/5 (60% wrong)`)
- Color-coded left border: 🔴 Hot (≥50% miss), 🟡 Warm (25-50%), 🟢 Cool (<25%), ⚪ Empty (never attempted)

### Isolation from regular Practice
- Backend queries filter `exam_sessions.mode = 'QUICKFIRE'`
- These stats are specific to QuickFire — your Practice sessions don't pollute the signal
- Conversely, QuickFire misses still flow into the GLOBAL per-question stats (visible in Manage, Q-stats, etc.) — the dedicated QuickFire page just gives you a mode-filtered view

### Endpoints
- `GET /api/quickfire/sessions/category/{id}` — last 25 QuickFire sessions for a category
- `GET /api/quickfire/question-stats/category/{id}` — per-question wrong-rate within QuickFire sessions only

### Data model (V18)
- Widens `exam_sessions.mode` CHECK constraint to allow `QUICKFIRE`
- `ExamMode.QUICKFIRE` enum value added

---


## Keyboard shortcuts cheatsheet

Press **?** anywhere in the app → modal shows every keyboard shortcut available.

### What's listed
Includes global navigation, exam-mode shortcuts (number keys for MC choices, T/F for True-False, Enter to submit), flashcard controls (Space to flip, arrow keys for carousel), Geography interactions (scroll to zoom, drag to rotate), and the scroll-to-top FAB keyboard trigger.

### Behaviors
- Press **?** → open
- Press **Esc** or click outside the modal → close
- Press **?** again → toggle off
- Suppressed when focus is in an input/textarea/contenteditable (so you don't trigger it mid-typing)

---

## Exam simulation mode

Real exam-day practice with no mid-exam feedback.

### How it works
A new mode (`SIMULATION`) accessible from each category card via a **🎓 Simulate** button.

Differences from regular ACTUAL mode:
- **No per-answer feedback** — the feedback box is fully suppressed
- **No "correct answer" reveal** mid-exam
- **No explanation text** shown after each submit
- Timer and per-question countdown still work (if configured)
- A purple "🎓 Simulation" badge in the exam header reminds you which mode you're in
- Final results screen shows the full breakdown with correct/wrong per question — same as ACTUAL

Use this for last-week-before-the-exam practice when you want the pressure of unknowns.

### Data model (V19)
- `exam_sessions.mode` CHECK constraint widened to accept `SIMULATION`
- `ExamMode.SIMULATION` enum value added
- Sessions persist to the DB like ACTUAL sessions — show up in History normally

---

## Achievements

A lightweight badge system that rewards milestones.

### Where
Nav → **🏆 Achievements**

### What's tracked
- 🎯 **First answer** — answered your very first question
- 💯 **Centurion** — 100 total correct
- 🏅 **Millenary** — 1000 total correct
- 🔥 **Week streak** — 7 consecutive days practiced
- 🌟 **Month streak** — 30 consecutive days practiced
- ⭐ **Perfect round** — 100% on a session with ≥5 questions
- 🗡 **Hard slayer** — 50 HARD-difficulty answers correct
- 🗺 **Explorer** — practiced in 10+ categories
- ⚡ **QuickFire champ** — 100% on a QuickFire round
- 🦉 **Night owl** — studied past midnight
- 🐦 **Early bird** — studied before 6 AM

### Visual design
Earned badges: colorful gradient card with a bouncing icon and the earned-on date.
Locked badges: grayscale card with "🔒 Locked" subtext — so you can see what's possible to earn.

### Evaluation
- Opportunistic: checks run after every `submitAnswer` and session completion
- Idempotent: same badge can only be earned once
- Silent: failures in the check don't block normal exam flow
- Progress tile at the top shows `N / Total earned` with a gradient fill bar

### Data model (V19)
- `achievements` table: `(user_id, code, earned_at)` with unique constraint on (user, code)

---

## Global question search

Search any question across every category from anywhere in the app.

### How to open
- 🔍 button in the top navigation
- Keyboard: **`/`** anywhere (except in an input field)
- Keyboard: **Ctrl+K** / **Cmd+K** anywhere
- Press **Esc** to close

### What it searches
Full-text match (case-insensitive, LIKE `%query%`) against:
- Question text
- Correct answer text

Returns up to 25 most-recently-updated matches.

### Results
Each result shows: question text (truncated to 2 lines), category name, type, difficulty, and ⭐ if favorited. Click any result → jumps to that question in Manage.

### Endpoint
`GET /api/search/questions?q=...&limit=25`

---

## Weekly goal

A weekly target that pairs with the daily goal ring.

### Where
Right beside the daily goal ring at the top of Categories, as a `📅 N/M` chip.

### How it works
- Default weekly goal: 100 questions
- Tracks answers over the last 7 UTC days (rolling)
- Chip turns green when you hit the target
- Stored in `users.weekly_goal` column

### Endpoints
- `GET /api/goal/weekly` → `{ weeklyGoal, answeredThisWeek, pctComplete }`
- `PUT /api/goal/weekly` with `{ goal: int }` to change the target

---

## Study plan generator

Generate a daily study plan for a specific category based on your exam date.

### Where
📋 button on each category card → opens a modal with the plan.

### What it computes
- **Total questions** in the category
- **Untouched questions** (never answered by you)
- **Days to exam** (from the category's exam date)
- **Suggested questions per day** = `ceil(untouched / days)`, floored at 1
- **Recommendation text** — concrete daily plan (e.g. "Cover the 240 untouched questions by doing ≈8 fresh + 20 review questions/day for the next 30 days")

### Edge cases
- No exam date set → defaults to a 30-day plan, suggests `total / 30` per day
- Exam date has passed → prompts to update the date

### Endpoint
`GET /api/study-plan/category/{id}` → `StudyPlanDto`

---

## Category mastery indicator

Visual mastery level per category based on rolling 90-day accuracy.

### Levels
- ⚪ **New** (<10 answers) — not enough data
- 🔴 **Struggling** (accuracy <60%)
- 🟡 **Learning** (60-80%)
- 🟢 **Proficient** (80-95%)
- 🏆 **Mastered** (≥95% accuracy over ≥30 answers) — with gentle pulsing glow animation

### Where
A chip on each category card showing the current level. Hover for exact accuracy %.

### How it's computed
`SUM(correct) / COUNT(*)` over `exam_answers` where `answered_at >= now - 90 days`, grouped by category. Returned by `GET /api/mastery`.

### Why 90 days
Captures recent trajectory — old data drops off so your "mastery" reflects how well you remember stuff NOW, not how you did a year ago.

---

## Study report PDF export

Downloadable PDF snapshot of your overall progress.

### Where
Nav → **Stats** → **📄 Download PDF report** button in the header.

### Contents
- Header with your name + generation timestamp
- Overall KPIs: total sessions, questions answered, accuracy
- Streak summary: current + longest
- Category mastery table (sorted by accuracy descending): Category / Level / Accuracy / Answers count

### Implementation
Uses the same `pdfmake` dependency already loaded for per-category PDF exports — no new dependencies. Lazy-loaded on first click.

### Filename
`study-report-YYYY-MM-DD.pdf`

---

## Quick-add question

A floating **+** button (bottom-right of every page) opens a drawer that lets you add a new MULTIPLE_CHOICE, IDENTIFICATION, or TRUE_FALSE question without leaving your current page.

### Trigger
- Click the floating **+** FAB
- Keyboard: **Ctrl+Shift+N** (anywhere, except inside an input field)

### Form
- Category picker (preselected if you're on `/manage/:id`)
- Type pills — MC / ID / T/F
- Question text (with clipboard image paste support inside it)
- Type-specific answer field (4 choices with radio for MC, text input for ID, True/False toggle)
- Optional difficulty pill (Easy/Medium/Hard)
- Optional explanation

### Flow
- **Save & add another** — persists the question, resets the form, keeps category + type sticky so you can rip through a batch
- **Save & close** — persists and closes the drawer
- Toasts confirm each save; errors surface inline

### What's not here
Complex types (MATCHING, MULTI_SELECT, CLOZE, ENUMERATION, ORDERING, blanks, multi-image choices, scoring modes, hints, notes) still require the full Manage page editor — Quick-add is tuned for the 80% case.

---

## Clipboard image paste

In both the Quick-add drawer AND the full Manage question editor, pasting an image with **Ctrl+V** into the question-text field uploads the image and attaches it to the question's `images` array.

### How
- The textarea's `(paste)` handler scans `clipboardData.items` for anything with `type: 'image/*'`
- Finds a blob → wraps in a named `File` (`pasted-{timestamp}.png`) → uploads via the existing `UploadService.uploadImage()` → adds the returned URL to `formImages`
- Textarea's default paste behavior is prevented so you don't get the OS's paste garbage (filename, screenshot path) in the text

### What this replaces
Previously you had to save a screenshot to disk → click Upload → navigate to file → confirm. Now Ctrl+C from a screenshot tool → Ctrl+V in the editor is one step.

---

## Unfinished exam resume banner

A persistent banner at the top of every non-exam page shows if you have an unfinished exam anywhere in the app — not just the category it belongs to.

### Detection
On every navigation, scans `localStorage` for `exam-progress-*` keys written by `persistProgress()` in the exam component. Picks the most recent snapshot (by `savedAt` timestamp) and shows a one-line banner:

> ⏯ **Unfinished quickfire exam** · at question 7 · saved 23 min ago   [Resume] [✕]

### Actions
- **Resume** → navigates to the exam route for that category + mode; the existing resume logic picks up the snapshot
- **✕ Discard** → deletes the snapshot from localStorage and hides the banner

### When it hides
- When you're inside `/exam/*` (don't nag mid-exam)
- When you discard the snapshot
- When you complete an exam (the completion handler already clears the snapshot)

---

## Leech review

A dedicated page that surfaces your "leech" questions — the ones you keep getting wrong — and lets you jump into a focused review session.

### What qualifies as a leech
Primary filter: **≥3 attempts** with **<40% accuracy** (so a single wrong answer isn't a leech, but 3-of-5 wrong is).
Secondary signal: **≥3 consecutive wrong** answers (from the most-recent 10 attempts).

### Where
Nav → **🩹 Leeches** (also linked from the top bar).

### UI
- One card per leech, severity-coded by a left border:
  - **Red (critical)** — 3+ consecutive wrong (fresh struggle)
  - **Orange (bad)** — accuracy under 25%
  - **Yellow (struggling)** — under 40%
- Each card: question text (2-line clamp), category + type + difficulty chips, streak indicator if any, big accuracy %, wrong/total count, direct **Edit →** link to the question's row on the Manage page
- **"Review weakest 20 now →"** button at the top → fires a new `LEECH_REVIEW` exam mode with those 20 question IDs preloaded

### Data flow
`GET /api/leeches?limit=50` → render cards → click Review → `POST /api/exam/start { mode: LEECH_REVIEW, questionIds: [...] }` → navigate to `/exam/:catId/LEECH_REVIEW`.

---

## Interleaved practice mode

Research-backed mode where you pick 2+ categories and questions are shuffled across all of them — no blocked-by-category runs.

### Why
Interleaved practice consistently beats blocked practice for long-term retention, because the brain has to do the harder work of context-switching and identifying which schema applies to each question.

### Launcher
Button on the Categories page header: **🔀 Interleaved practice**. Opens a modal:
- Grid of category chips — click to toggle selection (needs ≥2)
- "All" / "None" shortcuts
- Question-count input (default 20, max 200)
- **Start interleaved round →** fires `POST /api/exam/start { mode: INTERLEAVED, categoryIds: [...], questionLimit: N }`

### Data model (V20)
- `exam_sessions.mode = 'INTERLEAVED'` accepted by the widened CHECK constraint
- Session stores the first-picked question's category as its primary (so it shows up in History with a category chip), with the title prefixed `🔀 Interleaved (N categories)`

### Session handoff
The launcher pre-starts the session server-side, stashes the `ExamSessionDto` in `sessionStorage`, then navigates to the exam page with `?preloadSession=1`. The exam page picks up the preloaded session instead of calling `start` again.

---

## Study-time heatmap

GitHub-style contribution graph on `/heatmap` showing how many questions you answered each day.

### Layout
- 7 rows (days of the week) × ~26-52 columns (weeks)
- Darker purple = more questions. Scale is relative to your busiest day in range.
- Month labels across the top (auto-placed when the first-of-month lands on that column)
- Legend: "Less ▢ ▢ ▣ ▣ ■ More"
- Hover any cell → tooltip bar below shows `N questions · Wed, Mar 15`

### Range picker
90 days / 6 months / 1 year selectable from dropdown.

### KPI tiles above the grid
- Total questions answered in range
- Active days (count of days with > 0 questions)
- Best day (your personal record in range)

### Endpoint
`GET /api/activity/heatmap?days=182` → dense array of `{ date, count }` cells including zeros (backend fills gaps).

---

## Accuracy trends per category

Line chart on `/trends` showing your weekly accuracy per category over time.

### What you see
- SVG line chart with one series per category
- Y axis: 0% to 100% accuracy, with 25% grid lines
- X axis: weeks, downsampled to ~6 labels
- Each series: a color-coded line + dots
- Hover any dot → native tooltip shows `Category · week · accuracy% (correct/answered)`
- Clickable legend chips below the chart — click to isolate one, click again to show all

### Why weekly buckets
Daily is too noisy (a single wrong answer can swing it 50 points). Weekly smooths while still letting you see a month-over-month climb.

### Range picker
4 weeks / 12 weeks / 26 weeks / 1 year — default 12 weeks.

### Endpoint
`GET /api/trends/accuracy?days=84` → `TrendSeriesDto[]` per-category, each with `TrendPointDto[]` of weekly buckets (only weeks with activity).

---

## Near-duplicate question detection

On the Manage page, every question row that has a near-duplicate elsewhere in the same category shows a **⚠ Similar to #42** chip beside its number.

### Algorithm
Pure frontend, computed on-the-fly:
1. Tokenize each question's text into a set of 3+-letter lowercase words (stripping punctuation)
2. For every pair of questions, compute **Jaccard similarity** = `|A ∩ B| / |A ∪ B|`
3. Pairs with ≥70% overlap flag each other as near-duplicates
4. Short questions (<3 unique words) are skipped to avoid noise
5. Result is memoized per `this.questions()` reference so it doesn't recompute on every render

### Why this matters
As your question bank grows, you'll accidentally add questions with slightly different wording but the same meaning. The chip gives you a visual warning so you can decide: edit one to disambiguate, or delete the duplicate.

### Not a blocker
The chip is informational only — you can still save duplicates intentionally (sometimes same question / different difficulty is desirable). Just: it's visible.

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

- Flyway migrations (now at V20) run automatically on backend startup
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
- `categories.srs_enabled` (added in V16) — per-category spaced-repetition opt-in
- `question_srs` (added in V16) — per (user, question) SM-2 state
- `users.daily_goal` (added in V17) — per-user daily question target
- `categories.per_question_seconds` (added in V17) — optional per-question countdown
- `drill_scores` (added in V17) — 60-second drill run history
- `exam_sessions.mode = 'QUICKFIRE'` (added in V18) — tags QuickFire rounds as a distinct mode so they can be filtered separately in analytics
- `exam_sessions.mode = 'SIMULATION'` (added in V19) — real-exam-day simulation mode with no mid-exam feedback
- `users.weekly_goal` (added in V19) — per-user weekly question target
- `achievements` table (added in V19) — earned badges (code + earned_at per user)
- `exam_sessions.mode = 'INTERLEAVED'` (added in V20) — multi-category interleaved practice rounds
- `exam_sessions.mode = 'LEECH_REVIEW'` (added in V20) — targeted review of weak questions
- `idx_exam_answers_answered_at` and `idx_exam_sessions_user_started` (added in V20) — speed up heatmap/trends queries

See [`DESIGN.md`](./DESIGN.md) for column-level details.
