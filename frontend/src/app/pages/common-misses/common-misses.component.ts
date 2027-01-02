import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { CategoryService } from '../../services/category.service';
import { Category } from '../../models/category.model';
import { QuestionAnalytics } from '../../models/question-analytics.model';
import { MarkdownService } from '../../services/markdown.service';
import { ToastService } from '../../services/toast.service';
import { ExamService } from '../../services/exam.service';

type Scope = 'ALL' | 'FAVORITED_CATEGORIES' | 'CATEGORY';

@Component({
  selector: 'app-common-misses',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './common-misses.component.html',
  styleUrl: './common-misses.component.scss'
})
export class CommonMissesComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly categoryService = inject(CategoryService);
  private readonly markdown = inject(MarkdownService);
  private readonly toasts = inject(ToastService);
  private readonly examService = inject(ExamService);
  private readonly router = inject(Router);

  scope = signal<Scope>('ALL');
  categoryId = signal<number | null>(null);
  maxAccuracy = signal<number>(0.6);   // 60%
  minAttempts = signal<number>(2);
  categories = signal<Category[]>([]);
  results = signal<QuestionAnalytics[]>([]);
  loading = signal(false);
  searched = signal(false);
  starting = signal(false);

  revealAll = signal<boolean>(false);
  expandedRows = signal<Set<number>>(new Set());

  accuracyPercent = computed(() => Math.round(this.maxAccuracy() * 100));

  ngOnInit(): void {
    this.categoryService.list().subscribe({
      next: list => {
        this.categories.set(list);
        if (list.length > 0 && !this.categoryId()) this.categoryId.set(list[0].id);
      }
    });
  }

  setScope(s: Scope): void {
    this.scope.set(s);
    this.results.set([]);
    this.searched.set(false);
  }

  loadMisses(): void {
    this.loading.set(true);
    this.searched.set(true);
    this.results.set([]);
    const params: Record<string, string> = {
      scope: this.scope(),
      maxAccuracy: this.maxAccuracy().toString(),
      minAttempts: this.minAttempts().toString(),
    };
    if (this.scope() === 'CATEGORY' && this.categoryId()) {
      params['categoryId'] = this.categoryId()!.toString();
    }
    const qs = new URLSearchParams(params).toString();
    this.http.get<QuestionAnalytics[]>(`${environment.apiBaseUrl}/api/questions/common-misses?${qs}`).subscribe({
      next: list => {
        this.results.set(list);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.toasts.error(err?.error?.message ?? 'Could not load common misses');
      }
    });
  }

  toggleExpand(qid: number, ev?: MouseEvent): void {
    ev?.stopPropagation();
    const next = new Set(this.expandedRows());
    if (next.has(qid)) next.delete(qid);
    else next.add(qid);
    this.expandedRows.set(next);
  }
  isExpanded(qid: number): boolean { return this.expandedRows().has(qid); }
  toggleRevealAll(): void {
    this.revealAll.update(v => !v);
    if (this.revealAll()) {
      this.expandedRows.set(new Set(this.results().map(q => q.questionId)));
    } else {
      this.expandedRows.set(new Set());
    }
  }

  /** How many of the current results are IDENTIFICATION-type (QuickFire compatible). */
  identificationCount(): number {
    return this.results().filter(q => q.type === 'IDENTIFICATION').length;
  }

  /** Review these questions in QuickFire mode (typing, auto-check). IDENTIFICATION only. */
  startQuickFire(): void {
    if (this.starting() || this.results().length === 0) return;
    const idCount = this.identificationCount();
    if (idCount === 0) {
      this.toasts.error('No IDENTIFICATION-type questions — QuickFire only works with typed answers.');
      return;
    }
    const ids = this.results().filter(q => q.type === 'IDENTIFICATION').map(q => q.questionId);
    this.router.navigate(['/quickfire', 'all'], { queryParams: { ids: ids.join(',') } });
  }

  /** Review these questions in the regular Practice exam interface. Supports every question type. */
  startPractice(): void {
    if (this.starting() || this.results().length === 0) return;
    this.starting.set(true);
    const ids = this.results().map(q => q.questionId);
    this.examService.start({
      categoryId: null,
      mode: 'PRACTICE',
      questionIds: ids
    }).subscribe({
      next: s => {
        this.starting.set(false);
        // The session's categoryId is "inferred from the first question" but we're reviewing across.
        // Navigate via the returned categoryId — the exam component loads the session, not the category.
        this.router.navigate(['/exam', s.categoryId ?? 'all', 'PRACTICE']);
      },
      error: err => {
        this.starting.set(false);
        this.toasts.error(err?.error?.message ?? 'Could not start review');
      }
    });
  }

  md(text: string | null | undefined): string {
    return this.markdown.render(text ?? '');
  }

  accuracy(q: QuestionAnalytics): number {
    return q.timesAnswered === 0 ? 0 : q.timesFullyCorrect / q.timesAnswered;
  }
  severity(q: QuestionAnalytics): 'critical' | 'bad' | 'struggling' {
    const acc = this.accuracy(q);
    if (acc < 0.25) return 'critical';
    if (acc < 0.5) return 'bad';
    return 'struggling';
  }
}
