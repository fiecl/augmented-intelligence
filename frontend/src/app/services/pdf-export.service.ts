import { Injectable } from '@angular/core';
import type { Content, TDocumentDefinitions, StyleDictionary } from 'pdfmake/interfaces';
import { Category } from '../models/category.model';
import { QuestionDetail, ClozeBlank } from '../models/question-detail.model';
import { QuestionType } from '../models/exam.model';

export interface PdfExportOptions {
  /** 'answers' includes the answer key + explanations under each question. 'questions-only' omits them. */
  mode: 'questions-only' | 'answers';
  /** Shuffle question order (handy for producing a different-looking test from the same bank). */
  shuffle?: boolean;
}

@Injectable({ providedIn: 'root' })
export class PdfExportService {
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

    const docDef = this.buildDoc(category, questions, opts);
    const filename = this.safeFilename(category.name, opts);
    pdfMake.createPdf(docDef).download(filename);
  }

  /** Build the pdfmake document definition. */
  private buildDoc(cat: Category, questions: QuestionDetail[], opts: PdfExportOptions): TDocumentDefinitions {
    const list = opts.shuffle ? this.shuffleCopy(questions) : [...questions];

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

    // Question header: number + type + points
    stack.push({
      columns: [
        { width: 'auto', text: `${number}.`, style: 'qHead' },
        { width: '*',    text: ` ${q.text}`, style: 'qText', margin: [4, 0, 0, 0] as [number, number, number, number] },
        { width: 'auto', text: `${typeLabel} · ${q.points} pt${q.points === 1 ? '' : 's'}`, style: 'qType', alignment: 'right' }
      ],
      columnGap: 4
    });

    if (q.hint && includeAnswers) {
      stack.push({ text: `Hint: ${q.hint}`, style: 'qHint', margin: [12, 2, 0, 0] as [number, number, number, number] });
    } else if (q.hint && q.type === 'IDENTIFICATION') {
      // Hints also helpful for the student version, if they exist
      stack.push({ text: `Hint: ${q.hint}`, style: 'qHint', margin: [12, 2, 0, 0] as [number, number, number, number] });
    }

    // Type-specific body
    stack.push(...this.renderBody(q, includeAnswers));

    if (includeAnswers && q.explanation) {
      stack.push({
        text: `💬 ${q.explanation}`,
        style: 'explain',
        margin: [12, 6, 0, 0] as [number, number, number, number]
      });
    }

    return {
      stack,
      // Keep the question + its body + explanation on the same page if there's room;
      // when there isn't, pdfmake breaks between questions, which is what we want.
      unbreakable: false,
      margin: [0, 0, 0, 12] as [number, number, number, number]
    };
  }

  private renderBody(q: QuestionDetail, includeAnswers: boolean): Content[] {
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
        const items: Content[] = q.choices.map((c, idx) => {
          const marker = includeAnswers && c.correct ? '■' : '□';
          const label  = String.fromCharCode(65 + idx); // A, B, C…
          return {
            text: `${marker}  ${label}. ${c.text}`,
            style: 'choice',
            margin: [indent, 2, 0, 0]
          };
        });
        out.push(...items);
        break;
      }

      case 'ENUMERATION': {
        const n = q.acceptedAnswers?.length ?? 0;
        if (includeAnswers) {
          const lines = (q.acceptedAnswers ?? []).map((a, i) =>
            ({ text: `${i + 1}. ${a}`, style: 'answer', margin: [indent, 2, 0, 0] as [number, number, number, number] })
          );
          out.push({
            text: `Expected (${n} items):`,
            style: 'answerLabel',
            margin: [indent, 6, 0, 0]
          });
          out.push(...lines);
        } else {
          out.push({ text: `List ${n} item${n === 1 ? '' : 's'}:`, style: 'blank', margin: [indent, 6, 0, 2] });
          for (let i = 1; i <= n; i++) {
            out.push({ text: `${i}. ${this.blankLine(60)}`, style: 'blank', margin: [indent, 2, 0, 0] });
          }
        }
        break;
      }

      case 'MATCHING': {
        // Two columns: the left items, and the right items shuffled on the student version
        const lefts  = q.matchPairs.map(p => p.leftText);
        const rights = includeAnswers ? q.matchPairs.map(p => p.rightText)
                                      : this.shuffleCopy(q.matchPairs.map(p => p.rightText));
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
          out.push({
            text: 'Correct pairs: ' + q.matchPairs.map((p, i) =>
              `${i + 1}${String.fromCharCode(65 + i)}`).join(', '),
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
        if (includeAnswers) {
          const lines = items.map((it, i) => ({
            text: `${i + 1}. ${it}`, style: 'answer', margin: [indent, 2, 0, 0] as [number, number, number, number]
          }));
          out.push({ text: 'Correct order:', style: 'answerLabel', margin: [indent, 6, 0, 0] });
          out.push(...lines);
        } else {
          const shuffled = this.shuffleCopy(items);
          out.push({ text: 'Put in correct order (write a number beside each item):', style: 'blank', margin: [indent, 6, 0, 2] });
          const lines = shuffled.map(it => ({
            text: `____  ${it}`, style: 'choice', margin: [indent, 2, 0, 0] as [number, number, number, number]
          }));
          out.push(...lines);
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

  private shuffleCopy<T>(arr: T[]): T[] {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  private safeFilename(name: string, opts: PdfExportOptions): string {
    const slug = name.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'category';
    const suffix = opts.mode === 'answers' ? 'answers' : 'questions';
    return `${slug}-${suffix}.pdf`;
  }
}
