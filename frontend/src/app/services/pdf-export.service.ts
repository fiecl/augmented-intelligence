import { Injectable } from '@angular/core';
import type { Content, TDocumentDefinitions, StyleDictionary } from 'pdfmake/interfaces';
import { Category } from '../models/category.model';
import { QuestionDetail, ClozeBlank } from '../models/question-detail.model';
import { QuestionType } from '../models/exam.model';
import { MarkdownService } from './markdown.service';
import { inject } from '@angular/core';
import { environment } from '../../environments/environment';

export interface PdfExportOptions {
  /** 'answers' includes the answer key + explanations under each question. 'questions-only' omits them. */
  mode: 'questions-only' | 'answers';
  /** Shuffle question order (handy for producing a different-looking test from the same bank). */
  shuffle?: boolean;
  /**
   * Pre-fetched image data URLs, keyed by original imageUrl.
   * Images are optional — if the map is missing a key, that image is silently skipped.
   */
  imageCache?: Map<string, string>;
  /**
   * For MATCHING questions: precomputed order of right-side texts to display.
   * Keyed by question id. Ensures student + answer-key PDFs show the same shuffle.
   */
  matchingRightsOrder?: Map<number, string[]>;
  /**
   * For ORDERING questions: precomputed shuffled items to display on the student version.
   * Keyed by question id. Same purpose as above.
   */
  orderingShuffleOrder?: Map<number, string[]>;
  /**
   * Pre-rasterized math block data URLs, keyed by the ORIGINAL text string
   * (before markdown rendering). Any text containing $...$ or $$...$$
   * is converted to an image for pdfmake.
   */
  mathCache?: Map<string, string>;
  /** When true, build the doc without shuffling questions again (caller has already shuffled). */
  preserveOrder?: boolean;
}

@Injectable({ providedIn: 'root' })
export class PdfExportService {
  private readonly markdownService = inject(MarkdownService);

  /**
   * Build a pdfmake document from a category + its questions, then trigger a download.
   * pdfmake is lazy-loaded so its ~1MB payload only hits the wire when a user clicks "PDF".
   */
  async download(category: Category, questions: QuestionDetail[], opts: PdfExportOptions): Promise<void> {
    const pdfMakeModule = await import('pdfmake/build/pdfmake');
    const pdfFontsModule = await import('pdfmake/build/vfs_fonts');
    const pdfMake: any = (pdfMakeModule as any).default ?? pdfMakeModule;
    const vfs: any = (pdfFontsModule as any).pdfMake?.vfs
                   ?? (pdfFontsModule as any).default?.pdfMake?.vfs
                   ?? (pdfFontsModule as any).vfs;
    if (vfs) pdfMake.vfs = vfs;

    // If the caller didn't pre-fetch images, do it now so single downloads also include them
    const effectiveOpts: PdfExportOptions = { ...opts };
    if (!effectiveOpts.imageCache) {
      effectiveOpts.imageCache = await this.loadImages(questions);
    }
    if (!effectiveOpts.mathCache) {
      effectiveOpts.mathCache = await this.rasterizeMathBlocks(questions, effectiveOpts.mode === 'answers');
    }

    const docDef = this.buildDoc(category, questions, effectiveOpts);
    const filename = this.safeFilename(category.name, effectiveOpts);
    pdfMake.createPdf(docDef).download(filename);
  }

  /**
   * Download TWO PDFs: a randomized student version + a matching answer key.
   * Both share the same shuffled question order AND the same MATCHING/ORDERING
   * shuffle state so the answer key's "1→B, 2→A" references line up perfectly
   * with what's on the student paper.
   */
  async downloadBoth(category: Category, questions: QuestionDetail[]): Promise<void> {
    const pdfMakeModule = await import('pdfmake/build/pdfmake');
    const pdfFontsModule = await import('pdfmake/build/vfs_fonts');
    const pdfMake: any = (pdfMakeModule as any).default ?? pdfMakeModule;
    const vfs: any = (pdfFontsModule as any).pdfMake?.vfs
                   ?? (pdfFontsModule as any).default?.pdfMake?.vfs
                   ?? (pdfFontsModule as any).vfs;
    if (vfs) pdfMake.vfs = vfs;

    // 1. Shuffle question order ONCE — shared between both PDFs
    const shuffled = this.shuffleCopy(questions);

    // 2. Pre-compute MATCHING right-side shuffles so both PDFs reference the same letters
    const matchingRightsOrder = new Map<number, string[]>();
    const orderingShuffleOrder = new Map<number, string[]>();
    for (const q of shuffled) {
      if (q.type === 'MATCHING' && q.matchPairs?.length) {
        matchingRightsOrder.set(q.id, this.shuffleCopy(q.matchPairs.map(p => p.rightText)));
      } else if (q.type === 'ORDERING' && q.orderingItems?.length) {
        orderingShuffleOrder.set(q.id, this.shuffleCopy(q.orderingItems));
      }
    }

    // 3. Load all images ONCE — reused across both docs
    const imageCache = await this.loadImages(shuffled);
    // 3b. Rasterize math blocks ONCE (include answer-mode fields too so the answer key has math)
    const mathCache = await this.rasterizeMathBlocks(shuffled, true);

    const shared: Pick<PdfExportOptions, 'imageCache' | 'mathCache' | 'matchingRightsOrder' | 'orderingShuffleOrder' | 'preserveOrder'> = {
      imageCache,
      mathCache,
      matchingRightsOrder,
      orderingShuffleOrder,
      preserveOrder: true  // we've already shuffled; don't re-shuffle inside buildDoc
    };

    // 4. Build + download student PDF
    const studentOpts: PdfExportOptions = { ...shared, mode: 'questions-only' };
    const studentDoc = this.buildDoc(category, shuffled, studentOpts);
    pdfMake.createPdf(studentDoc).download(this.safeFilename(category.name, studentOpts, '-exam'));

    // 5. Build + download answer key PDF (small delay so the browser handles both downloads cleanly)
    await new Promise(r => setTimeout(r, 400));
    const answerOpts: PdfExportOptions = { ...shared, mode: 'answers' };
    const answerDoc = this.buildDoc(category, shuffled, answerOpts);
    pdfMake.createPdf(answerDoc).download(this.safeFilename(category.name, answerOpts, '-answer-key'));
  }

  // ========================================================================
  // Math rasterization (Tier B — PDF math support)
  // ========================================================================

  /** Quick check: does this text contain inline ($...$) or block ($$...$$) math? */
  private hasMath(text: string | null | undefined): boolean {
    if (!text) return false;
    return /\$[^$\n]+\$|\$\$[\s\S]+?\$\$/.test(text);
  }

  /**
   * Walk every text field in every question and pre-rasterize any that contains math
   * into a PNG data URL using the existing MarkdownService (KaTeX) + html2canvas.
   * Returns a Map<originalText, dataUrl>. The renderer looks up by original text
   * so caching only requires a hash of the source string.
   */
  private async rasterizeMathBlocks(questions: QuestionDetail[], includeAnswerFields: boolean): Promise<Map<string, string>> {
    const texts = new Set<string>();
    for (const q of questions) {
      if (this.hasMath(q.text)) texts.add(q.text!);
      if (q.choices) q.choices.forEach(c => { if (this.hasMath(c.text)) texts.add(c.text); });
      if (q.matchPairs) q.matchPairs.forEach(mp => {
        if (this.hasMath(mp.leftText)) texts.add(mp.leftText);
        if (this.hasMath(mp.rightText)) texts.add(mp.rightText);
      });
      if (q.orderingItems) q.orderingItems.forEach(it => { if (this.hasMath(it)) texts.add(it); });
      if (q.acceptedAnswers) q.acceptedAnswers.forEach(a => { if (this.hasMath(a)) texts.add(a); });
      if (q.clozeBlanks) q.clozeBlanks.forEach(b => b.acceptedAnswers.forEach(a => { if (this.hasMath(a)) texts.add(a); }));
      if (includeAnswerFields) {
        if (this.hasMath(q.explanation)) texts.add(q.explanation!);
        if (this.hasMath(q.correctAnswerText)) texts.add(q.correctAnswerText!);
      }
    }

    const cache = new Map<string, string>();
    if (texts.size === 0) return cache;

    // Lazy-load html2canvas only when there's math to render
    const html2canvas = (await import('html2canvas')).default;

    for (const text of texts) {
      try {
        const dataUrl = await this.renderMathToDataUrl(text, html2canvas);
        cache.set(text, dataUrl);
      } catch (e) {
        console.warn('[pdf] math rasterization failed for text:', text.slice(0, 60), e);
      }
    }
    return cache;
  }

  /** Render one math-containing text to a PNG data URL via offscreen HTML + html2canvas. */
  private async renderMathToDataUrl(text: string, html2canvas: any): Promise<string> {
    const html = this.markdownService.render(text);
    const container = document.createElement('div');
    container.style.cssText = [
      'position:absolute',
      'left:-10000px',
      'top:0',
      'width:520px',           // roughly the PDF content column width (pt ≈ px at 1x)
      'padding:6px 0',
      'background:#ffffff',
      'color:#111827',
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
      'font-size:14px',
      'line-height:1.4'
    ].join(';');
    container.innerHTML = html;
    document.body.appendChild(container);
    try {
      // Wait a tick so KaTeX fonts settle in the DOM
      await new Promise(r => requestAnimationFrame(() => r(null)));
      const canvas = await html2canvas(container, {
        backgroundColor: '#ffffff',
        scale: 2,              // crisp print rendering
        logging: false,
        useCORS: true
      });
      return canvas.toDataURL('image/png');
    } finally {
      document.body.removeChild(container);
    }
  }

  /**
   * Returns a pdfmake Content block for a given text: either an image (if math was
   * rasterized) or a plain styled text block (default).
   */
  private textOrMath(text: string, style: string, margin: [number, number, number, number], mathCache: Map<string, string> | undefined): any {
    const dataUrl = mathCache?.get(text);
    if (dataUrl) {
      // Pre-rendered math image
      return {
        image: dataUrl,
        width: 420,            // fits the content column; wide enough for most equations
        margin
      };
    }
    return { text, style, margin };
  }

  /**
   * Fetch every image referenced by the questions and convert each to a base64 data URL.
   * Returns a Map<originalImageUrl, dataUrl>. Images that fail to load are simply skipped —
   * the PDF still renders, just without that image.
   */
  private async loadImages(questions: QuestionDetail[]): Promise<Map<string, string>> {
    const urls = new Set<string>();
    for (const q of questions) {
      if (q.imageUrl) urls.add(q.imageUrl);
      if (q.images) q.images.forEach(u => { if (u) urls.add(u); });
      if (q.choices) q.choices.forEach(c => { if (c.imageUrl) urls.add(c.imageUrl); });
    }
    const map = new Map<string, string>();
    await Promise.all(Array.from(urls).map(async url => {
      try {
        const dataUrl = await this.fetchAsDataUrl(url);
        map.set(url, dataUrl);
      } catch (e) {
        // SVGs sometimes fail pdfmake's parse; ignore silently
        console.warn('[pdf] skipping image (fetch/convert failed):', url, e);
      }
    }));
    return map;
  }

  private async fetchAsDataUrl(url: string): Promise<string> {
    const token = localStorage.getItem('exam_practice_token');
    const absoluteUrl = /^https?:\/\//.test(url) ? url : `${environment.apiBaseUrl}${url}`;
    const headers: Record<string, string> = {};
    if (token && absoluteUrl.startsWith(environment.apiBaseUrl)) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const resp = await fetch(absoluteUrl, { headers });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const blob = await resp.blob();
    // pdfmake doesn't accept SVG data URLs directly — skip those
    if (blob.type === 'image/svg+xml') {
      throw new Error('SVG not supported in pdfmake — skipping');
    }
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  /** Build the pdfmake document definition. */
  private buildDoc(cat: Category, questions: QuestionDetail[], opts: PdfExportOptions): TDocumentDefinitions {
    const list = opts.preserveOrder ? [...questions] : (opts.shuffle ? this.shuffleCopy(questions) : [...questions]);

    const content: Content[] = [];

    // --- Header block ---
    content.push({
      stack: [
        { text: cat.name, style: 'title' },
        { text: this.subtitle(cat, list.length, opts), style: 'subtitle', margin: [0, 2, 0, 0] as [number, number, number, number] }
      ],
      margin: [0, 0, 0, 16] as [number, number, number, number]
    });

    if (cat.description) {
      content.push({ text: cat.description, style: 'desc', margin: [0, 0, 0, 16] as [number, number, number, number] });
    }

    // --- Questions ---
    for (let i = 0; i < list.length; i++) {
      const q = list[i];
      content.push(this.renderQuestion(q, i + 1, opts));
    }

    const styles: StyleDictionary = {
      title:    { fontSize: 18, bold: true },
      subtitle: { fontSize: 10, color: '#6b7280' },
      desc:     { fontSize: 10, italics: true, color: '#4b5563' },
      qHead:    { fontSize: 11, bold: true, color: '#1e3a8a' },
      qType:    { fontSize: 8, bold: true, color: '#6b7280' },
      qText:    { fontSize: 11 },
      qHint:    { fontSize: 9, italics: true, color: '#92400e' },
      choice:   { fontSize: 10 },
      answerLabel: { fontSize: 9, bold: true, color: '#065f46' },
      answer:   { fontSize: 10, color: '#065f46' },
      explain:  { fontSize: 9, italics: true, color: '#4b5563' },
      blank:    { fontSize: 10, color: '#9ca3af' }
    };

    return {
      content,
      styles,
      defaultStyle: { fontSize: 11, lineHeight: 1.35, color: '#111827' },
      pageSize: 'LETTER',
      pageMargins: [48, 56, 48, 56],
      header: (currentPage: number, pageCount: number) => ({
        text: `${cat.name}${opts.mode === 'answers' ? ' — Answer Key' : ''}`,
        alignment: 'right',
        margin: [0, 24, 48, 0] as [number, number, number, number],
        fontSize: 8,
        color: '#9ca3af'
      }),
      footer: (currentPage: number, pageCount: number) => ({
        columns: [
          { text: new Date().toLocaleDateString(), fontSize: 8, color: '#9ca3af', margin: [48, 0, 0, 0] as [number, number, number, number] },
          { text: `Page ${currentPage} / ${pageCount}`, alignment: 'right', fontSize: 8, color: '#9ca3af', margin: [0, 0, 48, 0] as [number, number, number, number] }
        ]
      })
    };
  }

  /** One question, formatted by its type. */
  private renderQuestion(q: QuestionDetail, number: number, opts: PdfExportOptions): Content {
    const typeLabel = this.typeLabel(q.type);
    const includeAnswers = opts.mode === 'answers';

    const stack: Content[] = [];

    // Question header: number + type + points.
    // If the question text contains math, we render just the "N." label and the type tag on
    // the header row, then drop the full (rasterized) math text on its own row below.
    const qMathUrl = opts.mathCache?.get(q.text);
    if (qMathUrl) {
      stack.push({
        columns: [
          { width: 'auto', text: `${number}.`, style: 'qHead' },
          { width: '*',    text: '', style: 'qText' },
          { width: 'auto', text: `${typeLabel} · ${q.points} pt${q.points === 1 ? '' : 's'}`, style: 'qType', alignment: 'right' }
        ],
        columnGap: 4
      });
      stack.push({ image: qMathUrl, width: 420, margin: [14, 2, 0, 4] } as any);
    } else {
      stack.push({
        columns: [
          { width: 'auto', text: `${number}.`, style: 'qHead' },
          { width: '*',    text: ` ${q.text}`, style: 'qText', margin: [4, 0, 0, 0] as [number, number, number, number] },
          { width: 'auto', text: `${typeLabel} · ${q.points} pt${q.points === 1 ? '' : 's'}`, style: 'qType', alignment: 'right' }
        ],
        columnGap: 4
      });
    }

    if (q.hint && includeAnswers) {
      stack.push({ text: `Hint: ${q.hint}`, style: 'qHint', margin: [12, 2, 0, 0] as [number, number, number, number] });
    } else if (q.hint && q.type === 'IDENTIFICATION') {
      // Hints also helpful for the student version, if they exist
      stack.push({ text: `Hint: ${q.hint}`, style: 'qHint', margin: [12, 2, 0, 0] as [number, number, number, number] });
    }

    // Images — question-level, inserted between the stem and the body
    const qImages = this.collectQuestionImages(q, opts.imageCache);
    for (const imgContent of qImages) {
      stack.push(imgContent);
    }

    // Type-specific body (now image-aware for MC/MS choices)
    stack.push(...this.renderBody(q, includeAnswers, opts));

    if (includeAnswers && q.explanation) {
      const explMathUrl = opts.mathCache?.get(q.explanation);
      if (explMathUrl) {
        stack.push({ text: '💬', style: 'explain', margin: [12, 6, 0, 0] as [number, number, number, number] });
        stack.push({ image: explMathUrl, width: 420, margin: [20, 1, 0, 0] } as any);
      } else {
        stack.push({
          text: `💬 ${q.explanation}`,
          style: 'explain',
          margin: [12, 6, 0, 0] as [number, number, number, number]
        });
      }
    }

    return {
      stack,
      // Keep the question + its body + explanation on the same page if there's room;
      // when there isn't, pdfmake breaks between questions, which is what we want.
      unbreakable: false,
      margin: [0, 0, 0, 12] as [number, number, number, number]
    };
  }

  private renderBody(q: QuestionDetail, includeAnswers: boolean, opts: PdfExportOptions): Content[] {
    const indent = 14;
    const out: Content[] = [];

    switch (q.type) {
      case 'IDENTIFICATION': {
        if (includeAnswers) {
          const answers = q.acceptedAnswers?.length ? q.acceptedAnswers : (q.correctAnswerText ? [q.correctAnswerText] : []);
          out.push({
            columns: [
              { width: 70, text: 'Answer:', style: 'answerLabel' },
              { width: '*', text: answers.join('  /  '), style: 'answer' }
            ],
            margin: [indent, 6, 0, 0]
          });
        } else {
          out.push({ text: this.blankLine(), style: 'blank', margin: [indent, 10, 0, 0] });
        }
        break;
      }

      case 'TRUE_FALSE': {
        const t = includeAnswers && q.correctAnswerText === 'true';
        const f = includeAnswers && q.correctAnswerText === 'false';
        out.push({
          columns: [
            { width: 70,  text: '', margin: [indent, 0, 0, 0] },
            { width: 'auto', text: (t ? '●' : '○') + ' True',  style: 'choice' },
            { width: 20, text: '' },
            { width: 'auto', text: (f ? '●' : '○') + ' False', style: 'choice' }
          ],
          margin: [0, 6, 0, 0] as [number, number, number, number]
        });
        break;
      }

      case 'MULTIPLE_CHOICE':
      case 'MULTI_SELECT': {
        for (let idx = 0; idx < q.choices.length; idx++) {
          const c = q.choices[idx];
          const marker = includeAnswers && c.correct ? '■' : '□';
          const label  = String.fromCharCode(65 + idx); // A, B, C…
          const text = c.text?.trim() || (c.imageUrl ? '(see image)' : '');
          const choiceMathUrl = opts.mathCache?.get(c.text);
          if (choiceMathUrl) {
            // Header line with marker + letter, then rasterized math below
            out.push({
              text: `${marker}  ${label}.`,
              style: 'choice',
              margin: [indent, 2, 0, 0]
            });
            out.push({
              image: choiceMathUrl,
              width: 360,
              margin: [indent + 18, 1, 0, 2]
            } as any);
          } else {
            out.push({
              text: `${marker}  ${label}. ${text}`,
              style: 'choice',
              margin: [indent, 2, 0, 0]
            });
          }
          // Per-choice image (indented further)
          if (c.imageUrl && opts.imageCache?.has(c.imageUrl)) {
            out.push({
              image: opts.imageCache.get(c.imageUrl),
              width: 180,
              margin: [indent + 18, 2, 0, 4]
            } as any);
          }
        }
        break;
      }

      case 'ENUMERATION': {
        const n = q.acceptedAnswers?.length ?? 0;
        if (includeAnswers) {
          out.push({
            text: `Expected (${n} items):`,
            style: 'answerLabel',
            margin: [indent, 6, 0, 0]
          });
          (q.acceptedAnswers ?? []).forEach((a, i) => {
            const aMath = opts.mathCache?.get(a);
            if (aMath) {
              out.push({ text: `${i + 1}.`, style: 'answer', margin: [indent, 2, 0, 0] });
              out.push({ image: aMath, width: 360, margin: [indent + 16, 0, 0, 2] } as any);
            } else {
              out.push({ text: `${i + 1}. ${a}`, style: 'answer', margin: [indent, 2, 0, 0] });
            }
          });
        } else {
          out.push({ text: `List ${n} item${n === 1 ? '' : 's'}:`, style: 'blank', margin: [indent, 6, 0, 2] });
          for (let i = 1; i <= n; i++) {
            out.push({ text: `${i}. ${this.blankLine(60)}`, style: 'blank', margin: [indent, 2, 0, 0] });
          }
        }
        break;
      }

      case 'MATCHING': {
        // Two columns: the left items, and the right items shuffled on the student version.
        // When MATCHING rights order was precomputed (BOTH export), use it in BOTH PDFs
        // so the "correct pairs" refs on the answer key match the student view's letters.
        const lefts  = q.matchPairs.map(p => p.leftText);
        const precomputedRights = opts.matchingRightsOrder?.get(q.id);
        const rights = precomputedRights
          ? precomputedRights
          : (includeAnswers ? q.matchPairs.map(p => p.rightText)
                            : this.shuffleCopy(q.matchPairs.map(p => p.rightText)));
        const rows = Math.max(lefts.length, rights.length);
        const tableBody: any[][] = [[
          { text: 'Left', style: 'qType' },
          { text: '',     style: 'qType' },
          { text: 'Right', style: 'qType' }
        ]];
        for (let i = 0; i < rows; i++) {
          const l = lefts[i]  ?? '';
          const r = rights[i] ?? '';
          const prefix = String.fromCharCode(65 + i); // A, B, C...
          const num    = i + 1;
          const arrow  = includeAnswers ? '→' : '____';
          tableBody.push([
            { text: `${num}. ${l}`, style: 'choice' },
            { text: arrow, style: 'choice', alignment: 'center' },
            { text: `${prefix}. ${r}`, style: 'choice' }
          ]);
        }
        out.push({
          table: { widths: ['*', 40, '*'], body: tableBody },
          layout: 'noBorders',
          margin: [indent, 6, 0, 0]
        });
        if (includeAnswers) {
          // Map each left's correct right-text → letter in the displayed rights column
          const pairsOut = q.matchPairs.map((p, i) => {
            const rightIdx = rights.indexOf(p.rightText);
            const letter = rightIdx >= 0 ? String.fromCharCode(65 + rightIdx) : '?';
            return `${i + 1}${letter}`;
          }).join(', ');
          out.push({
            text: 'Correct pairs: ' + pairsOut,
            style: 'answerLabel', margin: [indent, 4, 0, 0]
          });
        }
        break;
      }

      case 'CLOZE': {
        // Build a sentence replacing '___' with either numbered blanks or the filled-in answer
        const parts = (q.text || '').split(/_{3,}/);
        const blanks: ClozeBlank[] = q.clozeBlanks ?? [];
        const inlineRuns: any[] = [];
        for (let i = 0; i < parts.length; i++) {
          inlineRuns.push({ text: parts[i], style: 'qText' });
          if (i < parts.length - 1) {
            const b = blanks[i];
            if (includeAnswers && b) {
              inlineRuns.push({
                text: ` [${b.acceptedAnswers.join(' / ')}] `,
                style: 'answer', bold: true
              });
            } else {
              inlineRuns.push({ text: `  ______(${i + 1})______  `, style: 'blank' });
            }
          }
        }
        out.push({ text: inlineRuns, margin: [indent, 6, 0, 0] });
        break;
      }

      case 'ORDERING': {
        const items = q.orderingItems ?? [];
        const studentShuffle = opts.orderingShuffleOrder?.get(q.id) ?? this.shuffleCopy(items);
        if (includeAnswers) {
          // Answer key — show the student's shuffled view with the correct position number beside each
          out.push({ text: 'Correct order:', style: 'answerLabel', margin: [indent, 6, 0, 0] });
          items.forEach((it, correctIdx) => {
            const itMath = opts.mathCache?.get(it);
            if (itMath) {
              out.push({ text: `${correctIdx + 1}.`, style: 'answer', margin: [indent, 2, 0, 0] });
              out.push({ image: itMath, width: 360, margin: [indent + 16, 0, 0, 2] } as any);
            } else {
              out.push({ text: `${correctIdx + 1}. ${it}`, style: 'answer', margin: [indent, 2, 0, 0] });
            }
          });
          if (opts.orderingShuffleOrder?.has(q.id)) {
            // Add a mapping back to the student sheet's displayed order
            const positions = studentShuffle.map(it => items.indexOf(it) + 1).join(', ');
            out.push({
              text: `(In the student's shuffled order, these numbered: ${positions})`,
              style: 'explain', margin: [indent, 2, 0, 0]
            });
          }
        } else {
          out.push({ text: 'Put in correct order (write a number beside each item):', style: 'blank', margin: [indent, 6, 0, 2] });
          for (const it of studentShuffle) {
            const itMath = opts.mathCache?.get(it);
            if (itMath) {
              out.push({ text: `____`, style: 'choice', margin: [indent, 2, 0, 0] });
              out.push({ image: itMath, width: 360, margin: [indent + 20, 0, 0, 2] } as any);
            } else {
              out.push({ text: `____  ${it}`, style: 'choice', margin: [indent, 2, 0, 0] });
            }
          }
        }
        break;
      }
    }

    return out;
  }

  // ---------- helpers ----------

  private subtitle(cat: Category, count: number, opts: PdfExportOptions): string {
    const bits = [
      `${count} question${count === 1 ? '' : 's'}`,
      opts.mode === 'answers' ? 'Answer key' : 'Student version'
    ];
    if (cat.timeLimitMinutes) bits.push(`Time: ${cat.timeLimitMinutes} min`);
    return bits.join(' · ');
  }

  private typeLabel(t: QuestionType): string {
    return { IDENTIFICATION: 'ID', MULTIPLE_CHOICE: 'MC', TRUE_FALSE: 'T/F',
             ENUMERATION: 'ENUM', MULTI_SELECT: 'MS', MATCHING: 'MATCH',
             CLOZE: 'CLOZE', ORDERING: 'ORDER' }[t] ?? t;
  }

  private blankLine(dashes = 50): string {
    return '_'.repeat(dashes);
  }

  /**
   * Gather the question-level images (imageUrl + images[]) as pdfmake Content blocks.
   * Deduplicates so the primary imageUrl isn't rendered twice when it's also first in images[].
   */
  private collectQuestionImages(q: QuestionDetail, cache?: Map<string, string>): Content[] {
    if (!cache) return [];
    const out: Content[] = [];
    const seen = new Set<string>();
    const candidates: string[] = [];
    if (q.imageUrl) candidates.push(q.imageUrl);
    if (q.images) q.images.forEach(u => { if (u) candidates.push(u); });
    for (const url of candidates) {
      if (seen.has(url)) continue;
      seen.add(url);
      const dataUrl = cache.get(url);
      if (!dataUrl) continue;
      out.push({
        image: dataUrl,
        width: 360,
        margin: [14, 6, 0, 2]
      } as any);
    }
    return out;
  }

  private shuffleCopy<T>(arr: T[]): T[] {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  private safeFilename(categoryName: string, opts: PdfExportOptions, suffix: string = ''): string {
    const base = (categoryName || 'category').replace(/[^a-zA-Z0-9 _-]+/g, '').trim().replace(/\s+/g, '-');
    const tag = suffix ? suffix : (opts.mode === 'answers' ? '-answer-key' : '-questions');
    return `${base}${tag}.pdf`;
  }

  /**
   * Study report — a general progress snapshot PDF (not tied to a single category).
   * Includes overall KPIs, streak, top categories by mastery, recent sessions summary.
   */
  async exportStudyReport(data: {
    username: string;
    overallStats: any;
    streakSummary?: { currentStreak: number; longestStreak: number } | null;
    masteryList?: any[];
  }): Promise<void> {
    const pdfMakeModule = await import('pdfmake/build/pdfmake');
    const pdfFontsModule = await import('pdfmake/build/vfs_fonts');
    const pdfMake: any = (pdfMakeModule as any).default ?? pdfMakeModule;
    const vfs: any = (pdfFontsModule as any).pdfMake?.vfs
                   ?? (pdfFontsModule as any).default?.pdfMake?.vfs
                   ?? (pdfFontsModule as any).vfs;
    if (vfs) pdfMake.vfs = vfs;

    const s = data.overallStats || {};
    const content: any[] = [
      { text: '📊 Study Report', style: 'h1' },
      { text: `${data.username} · generated ${new Date().toLocaleString()}`, style: 'subtle', margin: [0, 0, 0, 20] },

      { text: 'Overall', style: 'h2' },
      {
        columns: [
          { text: `Total sessions:\n${s.totalSessions ?? 0}`, style: 'kpi' },
          { text: `Questions answered:\n${s.totalQuestionsAnswered ?? 0}`, style: 'kpi' },
          { text: `Accuracy:\n${s.overallAccuracy ? (s.overallAccuracy * 100).toFixed(1) + '%' : '—'}`, style: 'kpi' },
        ],
        margin: [0, 0, 0, 15]
      },
    ];

    if (data.streakSummary) {
      content.push(
        { text: 'Streak', style: 'h2' },
        {
          columns: [
            { text: `Current streak:\n${data.streakSummary.currentStreak} days`, style: 'kpi' },
            { text: `Longest streak:\n${data.streakSummary.longestStreak} days`, style: 'kpi' },
          ],
          margin: [0, 0, 0, 15]
        }
      );
    }

    if (data.masteryList && data.masteryList.length > 0) {
      content.push({ text: 'Category Mastery (last 90 days)', style: 'h2' });
      const sorted = [...data.masteryList].sort((a: any, b: any) => (b.accuracy ?? 0) - (a.accuracy ?? 0));
      const rows: any[][] = [[
        { text: 'Category', bold: true },
        { text: 'Level', bold: true },
        { text: 'Accuracy', bold: true, alignment: 'right' },
        { text: 'Answers', bold: true, alignment: 'right' }
      ]];
      for (const m of sorted) {
        rows.push([
          m.categoryName,
          m.level,
          { text: ((m.accuracy ?? 0) * 100).toFixed(0) + '%', alignment: 'right' },
          { text: String(m.totalAnswers ?? 0), alignment: 'right' },
        ]);
      }
      content.push({
        table: { headerRows: 1, widths: ['*', 'auto', 50, 50], body: rows },
        margin: [0, 0, 0, 15]
      });
    }

    const docDef = {
      content,
      styles: {
        h1: { fontSize: 20, bold: true, margin: [0, 0, 0, 5] },
        h2: { fontSize: 14, bold: true, margin: [0, 10, 0, 8] },
        kpi: { fontSize: 11, margin: [0, 0, 20, 0] },
        subtle: { fontSize: 9, color: '#6b7280' }
      },
      defaultStyle: { fontSize: 10 }
    };
    const filename = `study-report-${new Date().toISOString().split('T')[0]}.pdf`;
    pdfMake.createPdf(docDef).download(filename);
  }
}