import { Component, HostListener, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ExtrasV2Service } from '../../services/extras-v2.service';
import { SearchResult } from '../../models/extras-v2.model';

@Component({
  selector: 'app-global-search',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './global-search.component.html',
  styleUrl: './global-search.component.scss'
})
export class GlobalSearchComponent {
  private readonly svc = inject(ExtrasV2Service);
  private readonly router = inject(Router);

  open = signal(false);
  query = '';
  results = signal<SearchResult[]>([]);
  loading = signal(false);
  private timeout: any = null;

  @HostListener('window:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement;
    const inInput = target.matches('input, textarea, [contenteditable]');
    if (!inInput && (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'))) {
      e.preventDefault();
      this.openSearch();
    } else if (e.key === 'Escape' && this.open()) {
      this.close();
    }
  }

  openSearch(): void {
    this.open.set(true);
    this.query = '';
    this.results.set([]);
    queueMicrotask(() => {
      document.querySelector<HTMLInputElement>('.global-search-input')?.focus();
    });
  }
  close(): void { this.open.set(false); }

  onInput(): void {
    if (this.timeout) clearTimeout(this.timeout);
    const q = this.query.trim();
    if (q.length < 2) { this.results.set([]); return; }
    this.loading.set(true);
    this.timeout = setTimeout(() => {
      this.svc.search(q).subscribe({
        next: list => { this.results.set(list); this.loading.set(false); },
        error: () => this.loading.set(false)
      });
    }, 180);
  }

  /**
   * Turn question-text markdown into a clean one-line preview.
   * Strips headings, code fences, images, links, blockquotes, HTML, list markers,
   * math placeholders, and collapses whitespace. The result goes into {{ }} interpolation,
   * so Angular escapes anything that slips through — safe by construction.
   */
  preview(r: SearchResult): string {
    const text = r.questionText;
    if (!text || !text.trim()) {
      // Fall back: image-only question, or stored as blank
      const parts: string[] = [];
      if (r.hasImage) parts.push('🖼 Image question');
      if (r.correctAnswerText && r.correctAnswerText.trim()) {
        parts.push(`Answer: ${r.correctAnswerText.trim()}`);
      }
      return parts.length ? parts.join(' · ') : '(no question text)';
    }
    let t = text;
    // Fenced code blocks → their content
    t = t.replace(/```[a-zA-Z]*\n?([\s\S]*?)```/g, '$1');
    // Inline code backticks
    t = t.replace(/`([^`]+)`/g, '$1');
    // Images ![alt](url) → [image: alt] or empty if no alt
    t = t.replace(/!\[([^\]]*)\]\([^)]+\)/g, (_m, alt) => alt ? `[image: ${alt}]` : '[image]');
    // Links [text](url) → text
    t = t.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
    // Heading markers at line start
    t = t.replace(/^#{1,6}\s+/gm, '');
    // Blockquote markers at line start
    t = t.replace(/^>\s?/gm, '');
    // Horizontal rules
    t = t.replace(/^[-*_]{3,}\s*$/gm, '');
    // List markers (- * + or 1.) at line start
    t = t.replace(/^[\s]*[-*+]\s+/gm, '');
    t = t.replace(/^[\s]*\d+\.\s+/gm, '');
    // Bold/italic markers
    t = t.replace(/\*\*([^*]+)\*\*/g, '$1');
    t = t.replace(/__([^_]+)__/g, '$1');
    t = t.replace(/\*([^*]+)\*/g, '$1');
    t = t.replace(/_([^_]+)_/g, '$1');
    // Math wrappers — keep inner content
    t = t.replace(/\$\$([\s\S]+?)\$\$/g, '$1');
    t = t.replace(/\$([^$\n]+?)\$/g, '$1');
    // Any remaining HTML tags
    t = t.replace(/<[^>]+>/g, '');
    // Collapse whitespace
    t = t.replace(/\s+/g, ' ').trim();
    return t || '(empty)';
  }

  openQuestion(r: SearchResult): void {
    this.close();
    if (r.categoryId != null) this.router.navigate(['/manage', r.categoryId], { fragment: 'q-' + r.questionId });
  }
}
