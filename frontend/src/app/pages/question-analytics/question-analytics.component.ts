import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CategoryService } from '../../services/category.service';
import { Category } from '../../models/category.model';
import { QuestionAnalytics } from '../../models/question-analytics.model';
import { MarkdownService } from '../../services/markdown.service';

type SortKey = 'order' | 'answered' | 'accuracy' | 'last' | 'difficulty' | 'favorite';
type DifficultyFilter = 'ALL' | 'EASY' | 'MEDIUM' | 'HARD' | 'UNSET';
type FavFilter = 'ALL' | 'FAV' | 'NONFAV';

@Component({
  selector: 'app-question-analytics',
  standalone: true,
  imports: [CommonModule, FormsModule, DecimalPipe],
  templateUrl: './question-analytics.component.html',
  styleUrl: './question-analytics.component.scss'
})
export class QuestionAnalyticsComponent implements OnInit {
  private readonly categoryService = inject(CategoryService);
  private readonly markdown = inject(MarkdownService);
  private readonly router = inject(Router);

  categories = signal<Category[]>([]);
  selectedCategoryId = signal<number | null | 'ALL'>(null);
  revealAll = signal<boolean>(false);
  analytics = signal<QuestionAnalytics[]>([]);
  loading = signal(false);

  sortKey = signal<SortKey>('order');
  sortDir = signal<'asc' | 'desc'>('asc');

  difficultyFilter = signal<DifficultyFilter>('ALL');
  favoriteFilter = signal<FavFilter>('ALL');
  minAnswered = signal(0);

  /** When set, the Question column uses this fixed pixel width instead of auto-flex. */
  questionColPx = signal<number | null>(this.readStoredWidth());
  /** Question rows the user has clicked to expand (full wrap). */
  expandedRows = signal<Set<number>>(new Set<number>());
  private resizing = false;
  private resizeStartX = 0;
  private resizeStartWidth = 0;
  private readonly STORAGE_KEY = 'qstats.questionColPx';

  private readStoredWidth(): number | null {
    try {
      const v = localStorage.getItem('qstats.questionColPx');
      if (v == null) return null;
      const n = Number(v);
      return (isFinite(n) && n >= 160 && n <= 1200) ? n : null;
    } catch { return null; }
  }

  startResize(ev: MouseEvent): void {
    ev.preventDefault(); ev.stopPropagation();
    this.resizing = true;
    this.resizeStartX = ev.clientX;
    const el = document.querySelector<HTMLElement>('.analytics-table .row.head .col-q');
    this.resizeStartWidth = el ? el.getBoundingClientRect().width : (this.questionColPx() ?? 240);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    const mv = (e: MouseEvent) => this.onResizeMove(e);
    const mu = () => {
      this.resizing = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', mv);
      window.removeEventListener('mouseup', mu);
      const w = this.questionColPx();
      if (w != null) { try { localStorage.setItem(this.STORAGE_KEY, String(w)); } catch {} }
    };
    window.addEventListener('mousemove', mv);
    window.addEventListener('mouseup', mu);
  }

  private onResizeMove(e: MouseEvent): void {
    if (!this.resizing) return;
    const delta = e.clientX - this.resizeStartX;
    const next = Math.max(160, Math.min(1200, this.resizeStartWidth + delta));
    this.questionColPx.set(next);
  }

  resetWidth(): void {
    this.questionColPx.set(null);
    try { localStorage.removeItem(this.STORAGE_KEY); } catch {}
  }

  toggleExpand(questionId: number, ev: MouseEvent): void {
    ev.stopPropagation();
    const next = new Set(this.expandedRows());
    if (next.has(questionId)) next.delete(questionId);
    else next.add(questionId);
    this.expandedRows.set(next);
  }

  isExpanded(questionId: number): boolean {
    return this.expandedRows().has(questionId);
  }

  questionColStyle(): string {
    const w = this.questionColPx();
    return w ? (w + 'px') : 'minmax(160px, 2.6fr)';
  }

  readonly typeIcons: Record<string, string> = {
    MULTIPLE_CHOICE: '🔘',
    MULTI_SELECT: '☑️',
    TRUE_FALSE: '✅',
    IDENTIFICATION: '✏️',
    ENUMERATION: '📋',
    MATCHING: '🔗',
    CLOZE: '🧩',
    ORDERING: '🔢'
  };

  readonly filteredSorted = computed<QuestionAnalytics[]>(() => {
    let list = this.analytics();
    const diff = this.difficultyFilter();
    if (diff === 'UNSET') list = list.filter(q => !q.difficulty);
    else if (diff !== 'ALL') list = list.filter(q => q.difficulty === diff);

    const fav = this.favoriteFilter();
    if (fav === 'FAV') list = list.filter(q => q.favorite);
    else if (fav === 'NONFAV') list = list.filter(q => !q.favorite);

    if (this.minAnswered() > 0) list = list.filter(q => q.timesAnswered >= this.minAnswered());

    const key = this.sortKey();
    const dir = this.sortDir() === 'asc' ? 1 : -1;
    const sorted = [...list];
    sorted.sort((a, b) => {
      let va: number | string;
      let vb: number | string;
      switch (key) {
        case 'answered': va = a.timesAnswered; vb = b.timesAnswered; break;
        case 'accuracy':
          va = a.timesAnswered === 0 ? -1 : a.timesFullyCorrect / a.timesAnswered;
          vb = b.timesAnswered === 0 ? -1 : b.timesFullyCorrect / b.timesAnswered;
          break;
        case 'last':
          va = a.lastAnsweredAt ? Date.parse(a.lastAnsweredAt) : 0;
          vb = b.lastAnsweredAt ? Date.parse(b.lastAnsweredAt) : 0;
          break;
        case 'difficulty':
          va = this.diffRank(a.difficulty);
          vb = this.diffRank(b.difficulty);
          break;
        case 'favorite':
          va = a.favorite ? 1 : 0;
          vb = b.favorite ? 1 : 0;
          break;
        default: va = a.questionId; vb = b.questionId;
      }
      if (va < vb) return -1 * dir;
      if (va > vb) return 1 * dir;
      return 0;
    });
    return sorted;
  });

  readonly summary = computed(() => {
    const list = this.filteredSorted();
    const answered = list.filter(q => q.timesAnswered > 0);
    const totalAnswers = answered.reduce((s, q) => s + q.timesAnswered, 0);
    const totalCorrect = answered.reduce((s, q) => s + q.timesFullyCorrect, 0);
    const neverAnswered = list.length - answered.length;
    return {
      totalQuestions: list.length,
      answered: answered.length,
      neverAnswered,
      totalAnswers,
      overallAccuracy: totalAnswers === 0 ? 0 : totalCorrect / totalAnswers,
    };
  });

  ngOnInit(): void {
    this.categoryService.list().subscribe({
      next: list => {
        this.categories.set(list);
        if (list.length > 0) {
          const first = list[0].id;
          this.selectedCategoryId.set(first);
          this.loadFor(first);
        }
      }
    });
  }

  loadFor(categoryId: number | 'ALL'): void {
    this.selectedCategoryId.set(categoryId);
    this.loading.set(true);
    const obs = categoryId === 'ALL'
      ? this.categoryService.questionAnalyticsAll()
      : this.categoryService.questionAnalytics(categoryId);
    obs.subscribe({
      next: list => { this.analytics.set(list); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  toggleRevealAll(): void {
    this.revealAll.update(v => !v);
    if (this.revealAll()) {
      // Expand every row
      const ids = new Set(this.analytics().map(q => q.questionId));
      this.expandedRows.set(ids);
    } else {
      this.expandedRows.set(new Set());
    }
  }

  toggleSort(key: SortKey): void {
    if (this.sortKey() === key) {
      this.sortDir.update(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortKey.set(key);
      this.sortDir.set(key === 'order' ? 'asc' : 'desc');
    }
  }

  sortIndicator(key: SortKey): string {
    if (this.sortKey() !== key) return '';
    return this.sortDir() === 'asc' ? ' ▲' : ' ▼';
  }

  accuracy(q: QuestionAnalytics): number | null {
    if (q.timesAnswered === 0) return null;
    return q.timesFullyCorrect / q.timesAnswered;
  }

  accuracySeverity(q: QuestionAnalytics): 'hot' | 'warm' | 'cool' | 'empty' {
    const acc = this.accuracy(q);
    if (acc === null) return 'empty';
    if (acc >= 0.8) return 'cool';
    if (acc >= 0.5) return 'warm';
    return 'hot';
  }

  relativeTime(iso: string | null): string {
    if (!iso) return '—';
    const then = Date.parse(iso);
    if (!Number.isFinite(then)) return '—';
    const diff = Date.now() - then;
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    const months = Math.floor(days / 30);
    if (months < 12) return `${months}mo ago`;
    const years = Math.floor(days / 365);
    return `${years}y ago`;
  }

  private diffRank(d: string | null): number {
    switch (d) {
      case 'EASY':   return 1;
      case 'MEDIUM': return 2;
      case 'HARD':   return 3;
      default:       return 0;
    }
  }

  jumpToEdit(q: QuestionAnalytics): void {
    this.router.navigate(['/manage', q.categoryId]);
  }

  md(text: string | null | undefined): string {
    return this.markdown.render(text);
  }

}