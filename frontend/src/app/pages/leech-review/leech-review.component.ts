import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ExtrasV2Service } from '../../services/extras-v2.service';
import { ExamService } from '../../services/exam.service';
import { ToastService } from '../../services/toast.service';
import { Leech } from '../../models/extras-v2.model';
import { MarkdownService } from '../../services/markdown.service';

@Component({
  selector: 'app-leech-review',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './leech-review.component.html',
  styleUrl: './leech-review.component.scss'
})
export class LeechReviewComponent implements OnInit {
  private readonly extras = inject(ExtrasV2Service);
  private readonly markdown = inject(MarkdownService);
  private readonly examService = inject(ExamService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  leeches = signal<Leech[]>([]);
  loading = signal(true);
  starting = signal(false);
  shownAnswers = signal<Set<number>>(new Set());
  allAnswersShown = signal(false);

  criticalCount = computed(() => this.leeches().filter(l => this.severity(l) === 'critical').length);
  badCount = computed(() => this.leeches().filter(l => this.severity(l) === 'bad').length);
  strugglingCount = computed(() => this.leeches().filter(l => this.severity(l) === 'struggling').length);

  ngOnInit(): void {
    this.extras.leeches(50).subscribe({
      next: items => { this.leeches.set(items); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  startReview(): void {
    if (this.starting() || this.leeches().length === 0) return;
    this.starting.set(true);
    const ids = this.leeches().slice(0, 20).map(l => l.questionId);
    // Use existing specific-ids branch + LEECH_REVIEW mode
    this.examService.start({
      categoryId: null,
      mode: 'LEECH_REVIEW',
      questionIds: ids
    }).subscribe({
      next: s => {
        this.starting.set(false);
        this.router.navigate(['/exam', s.categoryId ?? 'leech', 'LEECH_REVIEW']);
      },
      error: err => {
        this.starting.set(false);
        this.toasts.error(err?.error?.message ?? 'Could not start review');
      }
    });
  }

  toggleAnswer(questionId: number): void {
    const next = new Set(this.shownAnswers());
    if (next.has(questionId)) next.delete(questionId);
    else next.add(questionId);
    this.shownAnswers.set(next);
    // Sync master toggle: true iff every leech's answer is now shown
    const allIds = this.leeches().map(l => l.questionId);
    this.allAnswersShown.set(allIds.length > 0 && allIds.every(id => next.has(id)));
  }

  isAnswerShown(questionId: number): boolean {
    return this.shownAnswers().has(questionId);
  }

  toggleAllAnswers(): void {
    if (this.allAnswersShown()) {
      this.shownAnswers.set(new Set());
      this.allAnswersShown.set(false);
    } else {
      this.shownAnswers.set(new Set(this.leeches().map(l => l.questionId)));
      this.allAnswersShown.set(true);
    }
  }

    severity(l: Leech): 'critical' | 'bad' | 'struggling' {
    if (l.consecutiveWrong >= 3) return 'critical';
    if (l.accuracy < 0.25) return 'bad';
    return 'struggling';
  }

  md(text: string | null | undefined): string {
    return this.markdown.render(text);
  }

}