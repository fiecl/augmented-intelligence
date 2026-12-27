# 📐 Math & Markdown Rendering — Reference Guide

Full LaTeX math + Markdown formatting support throughout the exam-practice app.
Powered by **KaTeX** (math) and **marked** (markdown), with lazy-loaded rasterization for PDF exports.

> Service: `frontend/src/app/services/markdown.service.ts`
> Entry point: `MarkdownService.render(src)` → returns sanitized HTML

---

## TL;DR — syntax cheat sheet

| What you want | Write this in question text | Renders as |
|---|---|---|
| Inline math | `The slope is $m = 2$.` | The slope is *m = 2*. |
| Display math (centered block) | `$$\int_0^1 x \, dx = \frac{1}{2}$$` | Block equation |
| Bold | `**bold**` | **bold** |
| Italic | `*italic*` | *italic* |
| Inline code | `` `let x = 5` `` | `let x = 5` |
| Code block | `` ```js<br>const x = 5;<br>``` `` | Multi-line code |
| Unordered list | `- item 1`<br>`- item 2` | • item 1<br>• item 2 |
| Line break | Two spaces at end of line, or blank line | New line / paragraph |

---

## Inline vs display math

- **Inline** — `$...$` on a single line, flows with the surrounding text. Good for small symbols: `The variable $x$ represents velocity.`
- **Display** — `$$...$$`, renders as a centered block on its own line with larger typography. Good for integrals, fractions, aligned equations.

**Example in JSON:**
```json
{
  "text": "A particle moves such that $v(t) = 3t^2 + 2$. Compute the distance traveled from $t = 0$ to $t = 2$: $$\\int_0^2 (3t^2 + 2) \\, dt$$"
}
```

---

## ⚠ JSON escaping gotchas

### Rule 1 — Double your backslashes

In JSON strings, `\` is the escape character. Every LaTeX command `\foo` must be written as `\\foo`:

| LaTeX source | In JSON |
|---|---|
| `\lambda` | `"\\lambda"` |
| `\int_0^1` | `"\\int_0^1"` |
| `\frac{1}{2}` | `"\\frac{1}{2}"` |
| `\sqrt{x}` | `"\\sqrt{x}"` |
| `\sum_{i=1}^n` | `"\\sum_{i=1}^n"` |
| `\\` (LaTeX newline) | `"\\\\"` |

So `$\lambda = 5$` in JSON becomes `"$\\lambda = 5$"`. Four backslashes in JSON = two at runtime = one LaTeX backslash for `\\`.

### Rule 2 — Dollar sign literals

If you need a literal `$` (e.g., prices), escape with `\$`:
```json
{
  "text": "The textbook costs \\$45 — is this a fair price?"
}
```
Otherwise the parser treats the first `$` as the start of a math region.

### Rule 3 — Watch out for `$` inside strings

A text like `"The equation $y = x^2$ is a parabola"` has two `$` and they pair up correctly. But `"The $100 you have..."` has ONE unescaped `$` that starts a region never closed. Always escape money/price `$` signs as `\$`.

---

## Per-question-type examples (with math in JSON)

### IDENTIFICATION

```json
{
  "type": "IDENTIFICATION",
  "text": "Evaluate: $$\\int_0^{\\pi} \\sin(x) \\, dx$$",
  "answer": ["2"],
  "explanation": "Antiderivative of $\\sin(x)$ is $-\\cos(x)$. Evaluated at $\\pi$ minus at $0$: $(-\\cos\\pi) - (-\\cos 0) = 1 + 1 = 2$."
}
```

### TRUE_FALSE

```json
{
  "type": "TRUE_FALSE",
  "text": "The function $f(x) = x^2$ is monotonically increasing on the interval $(-\\infty, 0)$.",
  "answer": ["FALSE"],
  "explanation": "On $(-\\infty, 0)$, $f'(x) = 2x < 0$, so $f$ is actually monotonically **decreasing** there."
}
```

### MULTIPLE_CHOICE — math in both question and choices

```json
{
  "type": "MULTIPLE_CHOICE",
  "text": "Which is the derivative of $f(x) = x^3 \\sin(x)$?",
  "explanation": "Product rule: $f'(x) = 3x^2 \\sin(x) + x^3 \\cos(x)$",
  "choices": [
    {"text": "$3x^2 \\cos(x)$",                      "correct": false},
    {"text": "$3x^2 \\sin(x) + x^3 \\cos(x)$",       "correct": true},
    {"text": "$3x^2 \\sin(x) - x^3 \\cos(x)$",       "correct": false},
    {"text": "$x^2 \\sin(x) + x^3 \\cos(x)$",        "correct": false}
  ]
}
```

### MULTI_SELECT

```json
{
  "type": "MULTI_SELECT",
  "text": "Which statements about the function $f(x) = e^{-x^2}$ are true?",
  "choices": [
    {"text": "$f(x)$ is symmetric about $x = 0$",                 "correct": true},
    {"text": "$\\lim_{x \\to \\infty} f(x) = 0$",                  "correct": true},
    {"text": "$f(x)$ has a maximum at $x = 1$",                    "correct": false},
    {"text": "$\\int_{-\\infty}^{\\infty} f(x) \\, dx = \\sqrt{\\pi}$", "correct": true}
  ]
}
```

### ENUMERATION

```json
{
  "type": "ENUMERATION",
  "text": "List the three solutions to $x^3 - 6x^2 + 11x - 6 = 0$.",
  "items": ["1", "2", "3"]
}
```

### CLOZE

```json
{
  "type": "CLOZE",
  "text": "The derivative of $x^n$ is ___, and the derivative of $e^{kx}$ is ___.",
  "blanks": [
    {"accepted": ["n*x^(n-1)", "nx^{n-1}", "n x^{n-1}"]},
    {"accepted": ["k*e^(kx)", "ke^{kx}", "k e^{kx}"]}
  ]
}
```

### MATCHING

```json
{
  "type": "MATCHING",
  "text": "Match each function with its derivative.",
  "pairs": [
    {"left": "$\\sin(x)$",     "right": "$\\cos(x)$"},
    {"left": "$\\cos(x)$",     "right": "$-\\sin(x)$"},
    {"left": "$\\tan(x)$",     "right": "$\\sec^2(x)$"},
    {"left": "$\\ln(x)$",      "right": "$\\frac{1}{x}$"},
    {"left": "$e^x$",          "right": "$e^x$"}
  ]
}
```

### ORDERING

```json
{
  "type": "ORDERING",
  "text": "Order these expressions from smallest to largest for $x > 100$:",
  "items": [
    "$\\log(x)$",
    "$\\sqrt{x}$",
    "$x$",
    "$x \\log(x)$",
    "$x^2$",
    "$2^x$"
  ]
}
```

---

## Common LaTeX commands — cheat sheet

### Greek letters
```
\alpha  \beta  \gamma  \delta  \epsilon  \zeta  \eta  \theta
\lambda \mu  \nu  \pi  \rho  \sigma  \tau  \phi  \chi  \psi  \omega
\Alpha  \Beta  \Gamma  \Delta ...   (uppercase)
```

### Math operators
```
\sum_{i=1}^{n}       Summation
\prod_{i=1}^{n}      Product
\int_{0}^{\infty}    Integral
\lim_{x \to 0}       Limit
\partial             Partial derivative
\nabla               Nabla / gradient
\infty               Infinity
```

### Fractions, powers, roots
```
\frac{a}{b}          Fraction
\sqrt{x}             Square root
\sqrt[3]{x}          Cube root
x^{2}                Superscript
x_{i}                Subscript
```

### Relations
```
\leq  \geq  \neq  \approx  \equiv  \sim  \propto
\in  \notin  \subset  \subseteq  \cup  \cap  \emptyset
```

### Arrows
```
\to  \rightarrow  \leftarrow  \Rightarrow  \Leftarrow  \Leftrightarrow
\mapsto  \longleftrightarrow
```

### Special structures
```
\binom{n}{k}                        Binomial coefficient
\begin{matrix} a & b \\ c & d \end{matrix}    2×2 matrix
\begin{align} x &= 5 \\ y &= 7 \end{align}   Aligned equations
\overrightarrow{AB}                  Vector arrow
\overline{x}                         Overline (mean)
\hat{x}                              Hat (unit vector)
```

### Full command reference
KaTeX supports a large subset of LaTeX — see the official [KaTeX Supported Functions list](https://katex.org/docs/supported.html) for everything that works.

---

## 🖼 Where math renders

As of **2026-12-27**, math renders on every page listed below. Previously only the Exam page had it — the rest of the app is now covered.

### ✅ Fully rendered
| Surface | Question text | Choice/item text | Explanation |
|---|:---:|:---:|:---:|
| **Exam** (all modes) | ✅ | ✅ | ✅ |
| **Flashcards** | ✅ | n/a | ✅ |
| **QuickFire** | ✅ | n/a | n/a |
| **Manage** (question list) | ✅ | ✅ | ✅ |
| **Leech Review** | ✅ | n/a | n/a |
| **Q-stats** (question analytics) | ✅ | n/a | n/a |
| **History-detail** (past attempts) | ✅ | ✅ | ✅ |
| **PDF exports** (single + BOTH) | ✅ | ✅ | ✅ |

### ⚠ Plain-text only (by design)
| Surface | Why |
|---|---|
| **Global search results** | Shows a truncated one-line preview — markdown is stripped for a readable glance. Click a result to jump to the full view with math. |
| **Form inputs** | The textarea in the question editor shows raw markdown (so you can edit it). The live preview beside it renders math. |
| **PDF filenames** | Plain-text only — special characters are stripped. |

---

## PDF export — how math gets in there

The PDF service (`pdf-export.service.ts`) is built on **pdfmake**, which only accepts text and images natively — no HTML. So math rendering in PDFs works like this:

1. Before building the pdfmake document, the service scans every text field (question text, choice text, explanation, match pairs, ordering items) for `$...$` or `$$...$$`.
2. For every text block that contains math, it:
   - Renders the markdown + KaTeX to HTML (via the same `MarkdownService`)
   - Drops that HTML into an offscreen `<div>` sized to the PDF column width
   - Uses `html2canvas` to rasterize the div to a PNG `dataURL`
   - Replaces the text with a pdfmake `image` block
3. For text blocks WITHOUT math, it stays as a pdfmake `text` block (selectable, searchable, uses pdfmake typography).

So your PDFs end up with crisp math images where needed and crisp text everywhere else.

### Caveats for PDF math
- Math regions are rendered at **2x scale** so they look sharp when printed or zoomed
- Very long math expressions wider than the PDF column (~380pt) might clip — break into display equations with `$$...$$`
- Math inside list items (bullets) renders correctly but the bullet marker is moved inline
- The rasterization happens in your browser before the download, so a PDF with ~100 math questions might take 3-5 seconds to export — still faster than rendering a browser page

---

## Quick test — one question that exercises everything

Paste this into your plain JSON import to verify math rendering end-to-end:

```json
{
  "category": "Math Render Smoke Test",
  "questions": [
    {
      "type": "MULTIPLE_CHOICE",
      "text": "Which equation represents the **Gaussian integral**?\n\nHint: it's related to the normal distribution.",
      "explanation": "The Gaussian integral is $$\\int_{-\\infty}^{\\infty} e^{-x^2} \\, dx = \\sqrt{\\pi}$$ and plays a central role in probability, statistics, and quantum mechanics.",
      "choices": [
        {"text": "$\\int_{-\\infty}^{\\infty} e^{-x^2} \\, dx = \\sqrt{\\pi}$", "correct": true},
        {"text": "$\\int_0^{\\infty} e^{-x^2} \\, dx = \\sqrt{\\pi}$",          "correct": false},
        {"text": "$\\int_{-\\infty}^{\\infty} e^{-x^2} \\, dx = \\pi$",         "correct": false},
        {"text": "$\\int_{-\\infty}^{\\infty} e^{x^2} \\, dx = \\sqrt{\\pi}$",  "correct": false}
      ]
    }
  ]
}
```

After import → start a PRACTICE round in "Math Render Smoke Test" → you should see:
- Question text with **bold** and the `_Hint..._` as a new paragraph
- Four choices each with a nicely-typeset integral
- After answering, the explanation paragraph followed by a centered display equation

Also export as PDF to verify math rendering in the PDF pipeline.

---

## Troubleshooting

| Problem | Likely cause | Fix |
|---|---|---|
| `$x^2$` shows as literal text with dollar signs | You're viewing on a surface without `md()` applied | Check the coverage table above; if the surface IS listed as supported, hard refresh (Cmd+Shift+R) |
| Backslash commands render wrong (e.g., `λambda`) | Single-backslashed in JSON | Double the backslashes: `\\lambda` not `\lambda` |
| The whole paragraph appears mangled | Unescaped `$` starting an unclosed math region | Find stray `$` and escape as `\$` |
| `$100` turned into math | `$` interpreted as start of math | Write `\$100` in JSON (saved as `\\$100`) |
| KaTeX error "Expected 'EOF'" or similar | Unmatched `{` or `\` command the renderer doesn't know | Check error details in browser console; remove unsupported commands |
| Math renders in Exam but is tiny/huge | Font-size CSS conflict | Verify `.katex` size in theme SCSS; defaults to `1.05em` |
| PDF math missing / blank spots | html2canvas / KaTeX font failed to load for rasterization | Wait a moment and try again (fonts cache after first PDF); or export without the math question to isolate |
| PDF math fuzzy on zoom | Rasterization scale too low | We render at 2x; bump to 3x in `renderMathBlockToDataUrl()` if you have very small math |

---

## For developers — where to touch things

| Change | Files |
|---|---|
| Add KaTeX macro / shortcut | `markdown.service.ts` → `MarkdownService.constructor` (use KaTeX `macros` option) |
| Change math rendering in exam | Already covered — `exam.component.html` uses `[innerHTML]="md(...)"` |
| Add math to a new surface | In that component's TS: `inject(MarkdownService)` and add `md(x) { return this.markdown.render(x) }`. In the template: `<span [innerHTML]="md(x)"></span>`. |
| Change PDF math scale/width | `pdf-export.service.ts` → `renderMathBlockToDataUrl()` constants |
| Disable math (fall back to plain text) | Remove the `$...$` replace blocks from `MarkdownService.render()` |

---

## Related docs
- [IMPORT-BUNDLE.md](./IMPORT-BUNDLE.md) — ZIP bundle import with images
- [FEATURES.md](./FEATURES.md) — feature list
- [DESIGN.md](./DESIGN.md) — architecture
- External: [KaTeX supported functions](https://katex.org/docs/supported.html)
