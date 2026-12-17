import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ExamService } from '../../services/exam.service';
import { SessionDetail } from '../../models/session-detail.model';

@Component({
  selector: 'app-history-detail',
  standalone: true,
  imports: [CommonModule, DatePipe, RouterLink],
  templateUrl: './history-detail.component.html',
  styleUrl: './history-detail.component.scss'
})
export class HistoryDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly examService = inject(ExamService);

  session = signal<SessionDetail | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);

  readonly percent = computed(() => {
    const s = this.session();
    if (!s) return 0;
    const possible = Number(s.pointsPossible ?? 0);
    const earned = Number(s.pointsEarned ?? 0);
    return possible > 0 ? Math.round((earned / possible) * 100) : 0;
  });

  /** Questions where the user did NOT earn full points (incorrect or partial). */
  readonly missedQuestionIds = computed<number[]>(() => {
    const s = this.session();
    if (!s) return [];
    return s.answers
      .filter(a => Number(a.pointsEarned) < Number(a.pointsPossible))
      .map(a => a.questionId);
  });
  readonly missedCount = computed(() => this.missedQuestionIds().length);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('sessionId'));
    if (!id) {
      this.router.navigate(['/history']);
      return;
    }
    this.examService.sessionDetail(id).subscribe({
      next: s => {
        this.session.set(s);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(err?.error?.message ?? 'Could not load session details.');
      }
    });
  }

  /** Start a fresh practice exam containing only the questions missed this session. */
  retakeMissed(): void {
    const s = this.session();
    const ids = this.missedQuestionIds();
    if (!s || ids.length === 0) return;
    this.router.navigate(['/exam', s.categoryId, 'PRACTICE'], {
      queryParams: { retake: s.sessionId }
    });
  }

  deleteSession(): void {
    const s = this.session();
    if (!s) return;
    if (!confirm(`Delete this ${s.categoryName} session from your history? This cannot be undone.`)) return;
    this.examService.deleteSession(s.sessionId).subscribe({
      next: () => this.router.navigate(['/history']),
      error: () => this.error.set('Could not delete session.')
    });
  }
}
