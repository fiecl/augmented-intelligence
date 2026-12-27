# 📦 ZIP Bundle Import — Reference Guide

Self-contained import of questions **and** their images in a single `.zip` file.
Ideal for exams with many images (anatomy, geography, diagrams, X-rays, flags, etc.) and for sharing a complete question bank across machines.

> Endpoint: `POST /api/import/questions-bundle` (multipart, `file=<zip>`)
> UI: **Import** page → **📦 ZIP bundle** section

---

## Why use this instead of plain JSON?

| | Plain JSON (`/api/import/questions`) | ZIP Bundle (`/api/import/questions-bundle`) |
|---|---|---|
| Images travel with the file | ❌ must be already on server | ✅ packed inside the `.zip` |
| Portable across machines | ❌ URLs break | ✅ fully self-contained |
| Best for | Adding questions that reference existing images | New exams, backups, sharing |
| File size | Small | Up to **100 MB** total |

---

## Bundle structure

A valid bundle is a `.zip` with these two things at the **top level** (not nested inside another folder):

```
my-exam.zip
├── questions.json          ← required
└── images/                 ← optional (only if any question references an image)
    ├── diagram.png
    ├── xray.jpg
    └── ecg.png
```

**Important:** `questions.json` must sit at the root of the archive. If you zip a folder named `my-exam/` that contains them, the server will look for `questions.json` at the top level and fail. See [Making the ZIP](#making-the-zip) below for the correct way to pack it.

---

## 🖼 Where images can go — support matrix

| Field | Supported? | Notes |
|---|:---:|---|
| **Question-level** `imageUrl` | ✅ | The primary image shown at the top of the question |
| **Question-level** `images[]` | ✅ | Carousel of extra images (first = main) |
| **`choices[].imageUrl`** (MC / MULTI_SELECT) | ✅ | Each choice can have its own image, with or without choice text |
| **`pairs[].left` / `pairs[].right`** (MATCHING) | ❌ text only | Use the question-level `images[]` + labels — see workaround below |
| **`items[]`** (ORDERING / ENUMERATION) | ❌ text only | Use the question-level `images[]` + labels — see workaround below |
| **`blanks[].accepted[]`** (CLOZE) | ❌ text only | Blanks are always text — images belong in the question stem |
| **`answer[]`** (IDENTIFICATION / TRUE_FALSE) | ❌ text only | Images belong in the question stem |

> 💡 **The pattern that works everywhere:** attach images to the **question itself** via `imageUrl` or `images[]`, label them in the question text (e.g. "image A, image B..."), then reference those labels in the type-specific fields (pairs, items, choices, etc.).

---

## 📋 Per-type examples with images

### IDENTIFICATION — classic "name this image"

```json
{
  "type": "IDENTIFICATION",
  "text": "What organ is this?",
  "imageUrl": "images/heart.png",
  "answer": ["heart"]
}
```

### TRUE_FALSE — image as evidence

```json
{
  "type": "TRUE_FALSE",
  "text": "The ECG strip above shows atrial fibrillation.",
  "imageUrl": "images/ecg-afib.jpg",
  "answer": ["TRUE"]
}
```

### ENUMERATION — image prompt, text list of items

```json
{
  "type": "ENUMERATION",
  "text": "List the four chambers of the heart visible in this diagram.",
  "imageUrl": "images/heart-labeled.png",
  "items": [
    "Right atrium",
    "Right ventricle",
    "Left atrium",
    "Left ventricle"
  ]
}
```

### MULTIPLE_CHOICE — text question, image choices

```json
{
  "type": "MULTIPLE_CHOICE",
  "text": "Which flag belongs to Japan?",
  "explanation": "A red disc on a white field.",
  "choices": [
    {"text": "",         "correct": false, "imageUrl": "images/flag-france.png"},
    {"text": "",         "correct": true,  "imageUrl": "images/flag-japan.png"},
    {"text": "",         "correct": false, "imageUrl": "images/flag-germany.png"},
    {"text": "",         "correct": false, "imageUrl": "images/flag-italy.png"}
  ]
}
```

> You can leave `text` as `""` for an image-only choice, or set both `text` and `imageUrl` for a captioned image.

### MULTIPLE_CHOICE — image question, text choices

```json
{
  "type": "MULTIPLE_CHOICE",
  "text": "What arrhythmia is shown on this ECG?",
  "imageUrl": "images/ecg-strip-mystery.jpg",
  "choices": [
    {"text": "Normal sinus rhythm",     "correct": false},
    {"text": "Atrial fibrillation",     "correct": true},
    {"text": "Ventricular tachycardia", "correct": false},
    {"text": "Complete heart block",    "correct": false}
  ]
}
```

### MULTIPLE_CHOICE — image question **and** image choices together

```json
{
  "type": "MULTIPLE_CHOICE",
  "text": "Which structure is marked with the arrow?",
  "imageUrl": "images/brain-arrowed.png",
  "choices": [
    {"text": "Cerebellum",     "correct": false, "imageUrl": "images/brain-cerebellum.png"},
    {"text": "Hippocampus",    "correct": true,  "imageUrl": "images/brain-hippocampus.png"},
    {"text": "Thalamus",       "correct": false, "imageUrl": "images/brain-thalamus.png"}
  ]
}
```

### MULTI_SELECT — multiple correct choices, each with an image

Same shape as MULTIPLE_CHOICE except multiple `"correct": true`.

```json
{
  "type": "MULTI_SELECT",
  "text": "Which of these are mammals?",
  "choices": [
    {"text": "Dog",     "correct": true,  "imageUrl": "images/dog.png"},
    {"text": "Shark",   "correct": false, "imageUrl": "images/shark.png"},
    {"text": "Dolphin", "correct": true,  "imageUrl": "images/dolphin.png"},
    {"text": "Eagle",   "correct": false, "imageUrl": "images/eagle.png"},
    {"text": "Bat",     "correct": true,  "imageUrl": "images/bat.png"}
  ]
}
```

### CLOZE — image gives context for the blanks

```json
{
  "type": "CLOZE",
  "text": "The organ pointed to in the X-ray is the ___ and it holds about ___ mL of air at full inflation.",
  "imageUrl": "images/chest-xray-pointer.png",
  "blanks": [
    {"accepted": ["lung", "left lung", "lungs"]},
    {"accepted": ["6000", "6 L", "6L"]}
  ]
}
```

---

## 🧩 MATCHING with images (the workaround)

**Native support:** `pairs[].left` and `pairs[].right` are **text-only** in the current schema. You cannot set a per-pair image. But you CAN use images in a matching question by anchoring them in the question's `images[]` and referencing them by label.

### Pattern A — match labeled images to text names

Put the images in the question's `images[]` array, label each with a letter in the question text, then the pair's `left` is the label and `right` is the answer.

```json
{
  "type": "MATCHING",
  "text": "Match each heart valve shown below (A, B, C, D) with its anatomical name.\n\nA — top-left image · B — top-right · C — bottom-left · D — bottom-right",
  "images": [
    "images/valve-mitral.png",
    "images/valve-tricuspid.png",
    "images/valve-aortic.png",
    "images/valve-pulmonary.png"
  ],
  "pairs": [
    {"left": "A", "right": "Mitral valve"},
    {"left": "B", "right": "Tricuspid valve"},
    {"left": "C", "right": "Aortic valve"},
    {"left": "D", "right": "Pulmonary valve"}
  ]
}
```

In the exam view the user sees the four images at the top and then the matching UI with `A`, `B`, `C`, `D` on the left column and the valve names on the right column to pair up.

### Pattern B — one large labeled diagram, match regions to names

```json
{
  "type": "MATCHING",
  "text": "Match each numbered structure in the diagram with its name.",
  "imageUrl": "images/brain-numbered.png",
  "pairs": [
    {"left": "1", "right": "Frontal lobe"},
    {"left": "2", "right": "Parietal lobe"},
    {"left": "3", "right": "Temporal lobe"},
    {"left": "4", "right": "Occipital lobe"},
    {"left": "5", "right": "Cerebellum"}
  ]
}
```

### Pattern C — short description ↔ named anatomy (common for identification)

```json
{
  "type": "MATCHING",
  "text": "Match each description to the corresponding organ in the diagram.",
  "imageUrl": "images/abdomen-organs.png",
  "pairs": [
    {"left": "Filters blood, produces bile",          "right": "Liver (organ #1 in diagram)"},
    {"left": "Stores bile, releases on demand",       "right": "Gallbladder (organ #2)"},
    {"left": "Produces insulin and digestive enzymes", "right": "Pancreas (organ #3)"},
    {"left": "Filters waste, makes urine",            "right": "Kidney (organ #4)"}
  ]
}
```

> 📝 **Future enhancement:** if you want true per-pair image support (image left ↔ text right, or image ↔ image), say the word and we can add `leftImageUrl` / `rightImageUrl` columns to the `match_pairs` table and extend the import DTO + exam UI. Not a huge change — schema migration + DTO + import service + question editor + exam renderer, maybe 7 files.

---

## 🔢 ORDERING with images (the workaround)

**Native support:** `items[]` is a text-only array of strings. Each entry is one orderable chip. No per-item image field exists.

### Pattern A — order labeled images

Put images in `images[]`, label with letters in the text, items are the letters in correct order.

```json
{
  "type": "ORDERING",
  "text": "Arrange these mitosis phase images (A → E) in the correct order.\n\nA — bottom image · B — middle-left · C — top · D — middle-right · E — bottom-right",
  "images": [
    "images/mitosis-prophase.png",
    "images/mitosis-metaphase.png",
    "images/mitosis-anaphase.png",
    "images/mitosis-telophase.png",
    "images/mitosis-cytokinesis.png"
  ],
  "items": [
    "A — Prophase",
    "B — Metaphase",
    "C — Anaphase",
    "D — Telophase",
    "E — Cytokinesis"
  ]
}
```

The orderable chips show `A — Prophase`, `B — Metaphase`... and the student orders them while glancing at the image carousel above.

### Pattern B — chronology of photos

```json
{
  "type": "ORDERING",
  "text": "Order these X-ray photos by date taken (oldest first).",
  "images": [
    "images/xray-2024-01.jpg",
    "images/xray-2024-06.jpg",
    "images/xray-2025-01.jpg",
    "images/xray-2025-07.jpg"
  ],
  "items": [
    "Image 1 — January 2024 (baseline)",
    "Image 2 — June 2024 (post-pneumonia)",
    "Image 3 — January 2025 (6-month recheck)",
    "Image 4 — July 2025 (1-year follow-up)"
  ]
}
```

### Pattern C — reaction / process steps (text items, diagram as context)

```json
{
  "type": "ORDERING",
  "text": "Order the glycolysis steps. Refer to the pathway diagram if you need a visual map.",
  "imageUrl": "images/glycolysis-pathway.png",
  "items": [
    "Glucose → Glucose-6-phosphate",
    "Glucose-6-phosphate → Fructose-6-phosphate",
    "Fructose-6-phosphate → Fructose-1,6-bisphosphate",
    "Fructose-1,6-bisphosphate → 2× G3P",
    "G3P → 1,3-bisphosphoglycerate",
    "1,3-BPG → Pyruvate (via further steps)"
  ]
}
```

> 📝 **Future enhancement:** if you want each orderable chip to show as an image on its own (so the user drags thumbnails directly), we'd add an `item_image_url` column to the accepted answers for ORDERING. Same note as MATCHING — small change if you want it.

---

## 📦 Complete bundle example — mixed types with images

```
anatomy-exam.zip
├── questions.json
└── images/
    ├── heart.png
    ├── brain-numbered.png
    ├── valve-mitral.png
    ├── valve-tricuspid.png
    ├── valve-aortic.png
    ├── valve-pulmonary.png
    ├── ecg-afib.jpg
    ├── flag-japan.png
    ├── flag-france.png
    ├── flag-germany.png
    ├── flag-italy.png
    ├── mitosis-prophase.png
    ├── mitosis-metaphase.png
    ├── mitosis-anaphase.png
    └── mitosis-telophase.png
```

`questions.json`:

```json
{
  "category": "Mixed Visual Exam",
  "timeLimitMinutes": 45,
  "questions": [
    {
      "type": "IDENTIFICATION",
      "text": "Name this organ.",
      "imageUrl": "images/heart.png",
      "answer": ["heart"]
    },
    {
      "type": "TRUE_FALSE",
      "text": "This ECG shows atrial fibrillation.",
      "imageUrl": "images/ecg-afib.jpg",
      "answer": ["TRUE"]
    },
    {
      "type": "MULTIPLE_CHOICE",
      "text": "Which flag belongs to Japan?",
      "choices": [
        {"text": "", "correct": false, "imageUrl": "images/flag-france.png"},
        {"text": "", "correct": true,  "imageUrl": "images/flag-japan.png"},
        {"text": "", "correct": false, "imageUrl": "images/flag-germany.png"},
        {"text": "", "correct": false, "imageUrl": "images/flag-italy.png"}
      ]
    },
    {
      "type": "MATCHING",
      "text": "Match each numbered brain region with its name.",
      "imageUrl": "images/brain-numbered.png",
      "pairs": [
        {"left": "1", "right": "Frontal lobe"},
        {"left": "2", "right": "Parietal lobe"},
        {"left": "3", "right": "Temporal lobe"},
        {"left": "4", "right": "Occipital lobe"}
      ]
    },
    {
      "type": "MATCHING",
      "text": "Match the valve image (A–D) with its name.\n\nA · B · C · D (left to right)",
      "images": [
        "images/valve-mitral.png",
        "images/valve-tricuspid.png",
        "images/valve-aortic.png",
        "images/valve-pulmonary.png"
      ],
      "pairs": [
        {"left": "A", "right": "Mitral"},
        {"left": "B", "right": "Tricuspid"},
        {"left": "C", "right": "Aortic"},
        {"left": "D", "right": "Pulmonary"}
      ]
    },
    {
      "type": "ORDERING",
      "text": "Arrange the mitosis phase images (A–D) in order.\n\nA — leftmost · B · C · D — rightmost",
      "images": [
        "images/mitosis-prophase.png",
        "images/mitosis-metaphase.png",
        "images/mitosis-anaphase.png",
        "images/mitosis-telophase.png"
      ],
      "items": [
        "A — Prophase",
        "B — Metaphase",
        "C — Anaphase",
        "D — Telophase"
      ]
    }
  ]
}
```

---

## How image paths are resolved

The server scans every `imageUrl`, every entry of `images[]`, and every `choices[].imageUrl` in your JSON. For each one:

| Value in JSON | Server action |
|---|---|
| `"images/diagram.png"` | Rewritten to `/uploads/<uuid>.png` (the saved copy) |
| `"diagram.png"` (just basename) | Also matches `images/diagram.png` — rewritten |
| `"/uploads/abc123.png"` | **Left as-is** (already-uploaded path) |
| `"https://example.com/pic.jpg"` | **Left as-is** (external URL) |
| `"images/missing.png"` (not in zip) | Left as-is + warning returned |

This means you can **mix sources** in one bundle — reference new bundle images alongside already-uploaded ones alongside external URLs.

---

## Making the ZIP

### macOS Finder
1. Put `questions.json` and the `images/` folder in a folder together
2. Open that folder, **select both** (`questions.json` + `images/`)
3. Right-click → **Compress 2 items** → produces `Archive.zip`
4. Rename to whatever you want (e.g. `my-exam.zip`)

> ⚠ Do NOT right-click the parent folder and compress it — that creates `my-exam/questions.json` inside the zip, which the server can't find.

### Windows
Select both items → right-click → **Send to → Compressed (zipped) folder**.

### Terminal (macOS/Linux)
```bash
cd my-exam-source     # folder containing questions.json and images/
zip -r ../my-exam.zip questions.json images/
```

### Verify the zip structure before uploading
```bash
unzip -l my-exam.zip
```
Should show entries like:
```
questions.json
images/diagram.png
images/xray.jpg
```

Not:
```
my-exam/questions.json          ← wrong — nested
my-exam/images/diagram.png
```

---

## Limits & safety

The server enforces these caps (change in `QuestionBundleImportService.java` if needed):

| Limit | Value | Why |
|---|---|---|
| Total extracted payload | **100 MB** | Prevents zip-bombs |
| Per image | **8 MB** | Matches the regular upload endpoint |
| `questions.json` | **4 MB** | Enough for thousands of questions |
| Entries in zip | **300** | Covers big exams, blocks bombs |
| Allowed image formats | `png`, `jpg/jpeg`, `webp`, `gif`, `svg` | Same as the regular upload endpoint |

Plus the multipart upload cap in `application.yml`: **120 MB** per request.

### Blocked silently (don't fail the import)
- `__MACOSX/` entries (macOS metadata)
- `.DS_Store` files
- Empty directory entries

### Blocked with a warning
- Paths with `..` (path traversal)
- Paths starting with `/` or containing `\`
- Non-image files inside `images/`
- Unexpected top-level files (anything that isn't `questions.json` or `images/*`)
- Image references in JSON that don't match any file in the bundle

---

## Upload flow

### Via the UI
1. Go to **Import** page
2. Pick your `.zip` under **📦 ZIP bundle**
3. Click **Import bundle**
4. Success toast shows: `Imported N question(s) into "<category>". M images extracted.`
5. If there were any non-fatal issues, a collapsible **⚠ N warnings** section appears below

### Via curl (for automation)
```bash
curl -X POST http://localhost:8080/api/import/questions-bundle \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "file=@my-exam.zip"
```

Response:
```json
{
  "imported": 24,
  "category": "Cardiology Review",
  "imagesExtracted": 18,
  "warnings": []
}
```

---

## Transactional behavior

- **JSON invalid** → nothing imported, but any images already extracted before the parse error sit in `/uploads/` unreferenced. Minor cost — these are small orphan files.
- **JSON valid but duplicate category** → same behavior as the plain JSON import (depends on the existing `QuestionImportService.importBatch` logic).
- **Image reference missing from bundle** → warning is added, that question is imported with the original `imageUrl` string unchanged (likely a broken image).
- **Partial zip corruption** → request fails with 400 before any import runs.

---

## Troubleshooting

| Problem | Likely cause | Fix |
|---|---|---|
| `Bundle is missing questions.json at the top level` | You zipped the parent folder instead of its contents | Re-zip at the right level (see [Making the ZIP](#making-the-zip)) |
| `questions.json is not valid JSON` | Syntax error in your JSON | Lint it with `jq . questions.json` or any JSON linter |
| `Bundle exceeds 100 MB extracted limit` | Too many / too large images | Compress images, split into multiple bundles, or raise the limit in `QuestionBundleImportService` |
| `Entry X exceeds its size limit` | One image is over 8 MB | Resize it or raise `MAX_PER_FILE_BYTES` |
| `Image reference not found in bundle: images/x.png` (warning) | Typo in the JSON path OR missing file | Check `unzip -l my-exam.zip` for the actual filenames |
| Import succeeds but images don't show | Browser cache serving a 404 | Hard refresh (Cmd+Shift+R / Ctrl+F5) |
| `413 Payload Too Large` from the frontend | Your `.zip` exceeds the multipart cap | Raise `spring.servlet.multipart.max-file-size` in `application.yml` (currently 120 MB) |

---

## Tips

- **Reuse the `images/` folder name** — the server only extracts from `images/` at the top level. Nested folders like `images/anatomy/heart.png` work too; reference them as `"imageUrl": "images/anatomy/heart.png"` in the JSON.
- **Consistent filenames** — use lowercase, no spaces, `kebab-case.png`. Easier to type in the JSON without typos.
- **Compress images before zipping** — PNG → WEBP can cut size by ~50% with no visible quality loss. Small images = faster uploads = larger bundles possible.
- **Keep bundles focused** — one exam per bundle is cleaner than "all my medical bundles" in one 100 MB mega-file. If anything fails, you don't lose everything.
- **Version bundles** — `anatomy-2026-12-27.zip`, `anatomy-2026-12-28.zip`. Makes it easy to re-import an older version if you break something.
- **Keep the source folder** — once you've created a bundle, keep the unzipped folder (`questions.json` + `images/`) somewhere safe. If you need to edit, re-zip, re-import.

---

## File locations (for reference)

- Controller: `backend/src/main/java/com/fiecl/exampractice/controller/ImportController.java` (`importBundle` method)
- Service: `backend/src/main/java/com/fiecl/exampractice/service/QuestionBundleImportService.java`
- Frontend page: `frontend/src/app/pages/import/import.component.{ts,html,scss}`
- Frontend service: `frontend/src/app/services/import.service.ts` (`importBundle` method)
- Multipart limits: `backend/src/main/resources/application.yml` → `spring.servlet.multipart`
- Uploads folder (inside backend container): `/app/uploads/`, mapped to the `uploads_data` named volume in `docker-compose.yml`
- Per-type entity fields: `backend/src/main/java/com/fiecl/exampractice/domain/{Question,QuestionChoice,MatchPair,AcceptedAnswer}.java`

---

## Related docs

- [API.md](./API.md) — full REST endpoint reference
- [FEATURES.md](./FEATURES.md) — feature list and descriptions
- [DESIGN.md](./DESIGN.md) — architecture + schema + migrations
