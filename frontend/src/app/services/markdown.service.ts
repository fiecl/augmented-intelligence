import { Injectable } from '@angular/core';
import { marked } from 'marked';
import katex from 'katex';

/**
 * Lightweight markdown + math renderer.
 *
 * Supports:
 *   - Standard markdown (bold, italic, lists, code blocks, inline code)
 *   - Inline math: $...$
 *   - Block math: $$...$$
 *
 * Returned HTML is sanitized by Angular's built-in sanitizer at bind time
 * (use [innerHTML], never bypassSecurityTrustHtml).
 */
@Injectable({ providedIn: 'root' })
export class MarkdownService {
  constructor() {
    marked.setOptions({ breaks: true, gfm: true });
  }

  /** Render markdown+math to sanitized HTML. */
  render(src: string | null | undefined): string {
    if (!src) return '';
    // Pre-process math BEFORE markdown — swap $$...$$ and $...$ for placeholders
    const blocks: string[] = [];
    const inlines: string[] = [];

    let text = src.replace(/\$\$([\s\S]+?)\$\$/g, (_m, tex) => {
      try {
        const html = katex.renderToString(tex, { displayMode: true, throwOnError: false });
        blocks.push(html);
        return `@@KB${blocks.length - 1}@@`;
      } catch { return _m; }
    });

    text = text.replace(/\$([^\$\n]+?)\$/g, (_m, tex) => {
      try {
        const html = katex.renderToString(tex, { displayMode: false, throwOnError: false });
        inlines.push(html);
        return `@@KI${inlines.length - 1}@@`;
      } catch { return _m; }
    });

    let html = marked.parse(text) as string;

    // Restore the math placeholders
    html = html.replace(/@@KB(\d+)@@/g, (_m, i) => blocks[+i] ?? '');
    html = html.replace(/@@KI(\d+)@@/g, (_m, i) => inlines[+i] ?? '');
    return html;
  }
}
