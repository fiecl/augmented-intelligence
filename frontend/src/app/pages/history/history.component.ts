import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ExamService } from '../../services/exam.service';
import { ExamSessionDto } from '../../models/exam.model';

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [CommonModule, DatePipe],
  templateUrl: './history.component.html',
  styleUrl: './history.component.scss'
})
export class HistoryComponent implements OnInit {
  private readonly examService = inject(ExamService);

  sessions = signal<ExamSessionDto[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);

  ngOnInit(): void {
    this.examService.history().subscribe({
      next: list => {
        this.sessions.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Could not load history.');
      }
    });
  }

  percent(s: ExamSessionDto): number {
    return s.totalQuestions ? Math.round((s.correctCount / s.totalQuestions) * 100) : 0;
  }

  deleteSession(s: ExamSessionDto): void {
    if (s.sessionId == null) return;
    if (!confirm(`Delete this ${s.categoryName} session from your history?`)) return;
    this.examService.deleteSession(s.sessionId).subscribe({
      next: () => this.sessions.update(list => list.filter(x => x.sessionId !== s.sessionId)),
      error: () => this.error.set('Could not delete session.')
    });
  }
}
