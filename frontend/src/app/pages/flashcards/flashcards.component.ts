import { Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { QuestionService } from '../../services/question.service';
import { CategoryService } from '../../services/category.service';
import { QuestionDetail } from '../../models/question-detail.model';
import { Category } from '../../models/category.model';
import { StudyTrackerService } from '../../services/study-tracker.service';
import { MarkdownService } from '../../services/markdown.service';

type SelfGrade = 'skip' | 'hard' | 'easy';

/**
 * Lightweight self-grading study mode. One question at a time:
 *   front: the question text + choices/hint (no answer)
 *   back:  flip to see the correct answer + explanation
 * You rate yourself Easy / Hard / Skip and move on. Favorite-flagging is still here.
 * No session is persisted — it's purely a recall drill.
 */
@Component({
  selector: 'app-flashcards',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './flashcards.component.html',
  styleUrl: './flashcards.component.scss'
})
export class FlashcardsComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly markdown = inject(MarkdownService);
  private readonly router = inject(Router);
  private readonly questionService = inject(QuestionService);
  private readonly categoryService = inject(CategoryService);
  private readonly studyTracker = inject(StudyTrackerService);

  category = signal<Category | null>(null);
  questions = signal<QuestionDetail[]>([]);
  idx = signal(0);
  flipped = signal(false);
  stats = signal({ easy: 0, hard: 0, skipped: 0 });
  loading = signal(true);
  error = signal<string | null>(null);
  favoritesOnly = false;
  mistakeStats = signal<Map<number, { wrong: number; total: number }>>(new Map());

  readonly current = computed<QuestionDetail | null>(() => {
    const qs = this.questions();
    return qs.length > 0 ? qs[this.idx()] : null;
  });

  readonly progress = computed(() => {
    const qs = this.questions();
    if (qs.length === 0) return '0 / 0';
    return `${this.idx() + 1} / ${qs.length}`;
  });

  readonly done = computed(() => this.questions().length > 0 && this.idx() >= this.questions().length);

  ngOnInit(): void {
    const categoryId = Number(this.route.snapshot.paramMap.get('categoryId'));
    if (!categoryId) { this.router.navigate(['/categories']); return; }

    this.categoryService.get(categoryId).subscribe({
      next: cat => this.category.set(cat),
      error: () => {}
    });

    // Per-question mistake history for the deck
    this.categoryService.mistakeStats(categoryId).subscribe({
      next: stats => {
        const m = new Map<number, { wrong: number; total: number }>();
        for (const s of stats) m.set(s.questionId, { wrong: s.timesWrong, total: s.timesAnswered });
        this.mistakeStats.set(m);
      },
      error: () => {}
    });

    const favoritesOnly = this.route.snapshot.queryParamMap.get('favorites') === '1';
    this.favoritesOnly = favoritesOnly;
    this.questionService.listByCategory(categoryId).subscribe({
      next: qs => {
        const filtered = favoritesOnly ? qs.filter(q => q.favorite) : qs;
        if (filtered.length === 0 && favoritesOnly) {
          this.error.set('No favorited questions in this category yet.');
          this.loading.set(false);
          return;
        }
        this.questions.set(this.shuffle(filtered));
        this.loading.set(false);
        this.studyTracker.start();
      },
      error: err => {
        this.loading.set(false);
        this.error.set(err?.error?.message ?? 'Could not load questions.');
      }
    });
  }

  flip(): void { this.flipped.update(v => !v); }

  grade(g: SelfGrade): void {
    this.stats.update(s => ({
      easy: s.easy + (g === 'easy' ? 1 : 0),
      hard: s.hard + (g === 'hard' ? 1 : 0),
      skipped: s.skipped + (g === 'skip' ? 1 : 0)
    }));
    this.flipped.set(false);
    this.idx.update(i => i + 1);
  }

  toggleFavorite(): void {
    const q = this.current(); if (!q) return;
    this.questionService.setFavorite(q.id, !q.favorite).subscribe({
      next: upd => {
        this.questions.update(list => list.map(x => x.id === q.id ? upd : x));
      }
    });
  }

  historyFor(questionId: number): { wrong: number; total: number } | null {
    return this.mistakeStats().get(questionId) ?? null;
  }
  isRough(questionId: number): boolean {
    const h = this.historyFor(questionId);
    return !!h && h.total > 0 && h.wrong / h.total >= 0.5;
  }

  letter(i: number): string { return String.fromCharCode(65 + i); }

  restart(): void {
    this.questions.update(qs => this.shuffle(qs));
    this.idx.set(0);
    this.flipped.set(false);
    this.stats.set({ easy: 0, hard: 0, skipped: 0 });
  }

  /** Format the answer side per question type. */
  answerText(q: QuestionDetail): string {
    switch (q.type) {
      case 'IDENTIFICATION':
        return q.acceptedAnswers?.length ? q.acceptedAnswers.join('  /  ') : (q.correctAnswerText ?? '');
      case 'TRUE_FALSE':
        return (q.correctAnswerText ?? '').toUpperCase();
      case 'MULTIPLE_CHOICE':
      case 'MULTI_SELECT': {
        const correct = q.choices.filter(c => c.correct).map(c => c.text);
        return correct.join('  ·  ');
      }
      case 'ENUMERATION':
        return (q.acceptedAnswers ?? []).map((a, i) => `${i + 1}. ${a}`).join('\n');
      case 'MATCHING':
        return q.matchPairs.map(p => `${p.leftText} → ${p.rightText}`).join('\n');
      case 'CLOZE':
        return (q.clozeBlanks ?? []).map((b, i) => `[${i + 1}] ${b.acceptedAnswers.join(' / ')}`).join('\n');
      case 'ORDERING':
        return (q.orderingItems ?? []).map((s, i) => `${i + 1}. ${s}`).join('\n');
    }
  }

  // ===== Keyboard =====
  @HostListener('document:keydown', ['$event'])
  handleKey(ev: KeyboardEvent): void {
    const t = ev.target as HTMLElement | null;
    const tag = (t?.tagName ?? '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    if (this.done()) return;

    switch (ev.key) {
      case ' ':
      case 'Enter':
        ev.preventDefault(); this.flip(); break;
      case 'ArrowRight':
      case 'n':
        ev.preventDefault(); this.grade('skip'); break;
      case '1': case 'e': case 'E':
        ev.preventDefault(); this.grade('easy'); break;
      case '2': case 'h': case 'H':
        ev.preventDefault(); this.grade('hard'); break;
      case 's': case 'S': case '*':
        ev.preventDefault(); this.toggleFavorite(); break;
    }
  }

  private shuffle<T>(arr: T[]): T[] {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  ngOnDestroy(): void { this.studyTracker.stop(); }

  goHome(): void { this.router.navigate(['/categories']); }

  md(text: string | null | undefined): string {
    return this.markdown.render(text);
  }

}