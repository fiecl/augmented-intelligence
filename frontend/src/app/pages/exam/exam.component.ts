import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ExamService } from '../../services/exam.service';
import {
  AnswerResult,
  ExamMode,
  ExamSessionDto,
  QuestionDto
} from '../../models/exam.model';

@Component({
  selector: 'app-exam',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './exam.component.html',
  styleUrl: './exam.component.scss'
})
export class ExamComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly examService = inject(ExamService);

  session = signal<ExamSessionDto | null>(null);
  currentIndex = signal(0);
  loading = signal(true);
  error = signal<string | null>(null);

  // Per-question state
  selectedChoiceId = signal<number | null>(null);
  textAnswer = signal<string>('');
  result = signal<AnswerResult | null>(null);
  correctCount = signal(0);
  finished = signal(false);

  readonly currentQuestion = computed<QuestionDto | null>(() => {
    const s = this.session();
    if (!s) return null;
    return s.questions[this.currentIndex()] ?? null;
  });

  readonly progress = computed(() => {
    const s = this.session();
    if (!s) return '';
    return `Question ${this.currentIndex() + 1} of ${s.questions.length}`;
  });

  ngOnInit(): void {
    const categoryId = Number(this.route.snapshot.paramMap.get('categoryId'));
    const mode = this.route.snapshot.paramMap.get('mode') as ExamMode;

    if (!categoryId || (mode !== 'PRACTICE' && mode !== 'ACTUAL')) {
      this.router.navigate(['/categories']);
      return;
    }

    this.examService.start({ categoryId, mode, questionLimit: 10 }).subscribe({
      next: s => {
        this.session.set(s);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(err?.error?.message ?? 'Could not start the exam.');
      }
    });
  }

  submitAnswer(): void {
    const q = this.currentQuestion();
    const s = this.session();
    if (!q || !s) return;

    const payload = {
      sessionId: s.sessionId,
      questionId: q.id,
      choiceId: q.type === 'MULTIPLE_CHOICE' ? this.selectedChoiceId() ?? undefined : undefined,
      textAnswer: q.type === 'IDENTIFICATION' ? this.textAnswer() : undefined
    };

    if (q.type === 'MULTIPLE_CHOICE' && !payload.choiceId) return;
    if (q.type === 'IDENTIFICATION' && !payload.textAnswer?.trim()) return;

    this.examService.submitAnswer(payload).subscribe({
      next: r => {
        this.result.set(r);
        if (r.correct) this.correctCount.update(c => c + 1);
      },
      error: err => this.error.set(err?.error?.message ?? 'Could not submit answer.')
    });
  }

  next(): void {
    const s = this.session();
    if (!s) return;

    const isLast = this.currentIndex() === s.questions.length - 1;
    if (isLast) {
      this.finish();
      return;
    }

    this.currentIndex.update(i => i + 1);
    this.selectedChoiceId.set(null);
    this.textAnswer.set('');
    this.result.set(null);
  }

  private finish(): void {
    const s = this.session();
    if (!s) return;

    this.finished.set(true);

    if (s.sessionId != null) {
      this.examService.complete(s.sessionId).subscribe();
    }
  }

  isChoiceCorrect(choiceText: string): boolean {
    return this.result()?.correct === true && this.result()?.correctAnswer === choiceText;
  }

  isChoiceSelected(choiceId: number): boolean {
    return this.selectedChoiceId() === choiceId;
  }

  goHome(): void {
    this.router.navigate(['/categories']);
  }

  goHistory(): void {
    this.router.navigate(['/history']);
  }
}
