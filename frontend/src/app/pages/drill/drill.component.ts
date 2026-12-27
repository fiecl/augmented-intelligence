import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ExtrasService } from '../../services/extras.service';
import { QuestionService } from '../../services/question.service';
import { CategoryService } from '../../services/category.service';
import { MarkdownService } from '../../services/markdown.service';

interface DrillQ {
  id: number;
  categoryId: number;
  text: string;
  type: string;
  choices: { id: number; text: string; correct: boolean }[];
  correctAnswerText: string | null;
  acceptedAnswers: string[];
}

@Component({
  selector: 'app-drill',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './drill.component.html',
  styleUrl: './drill.component.scss'
})
export class DrillComponent implements OnInit, OnDestroy {
  private readonly extras = inject(ExtrasService);
  private readonly markdown = inject(MarkdownService);
  private readonly questionService = inject(QuestionService);
  private readonly categoryService = inject(CategoryService);
  private readonly router = inject(Router);

  readonly totalSeconds = 60;
  pool = signal<DrillQ[]>([]);
  currentIdx = signal(0);
  correct = signal(0);
  attempted = signal(0);
  timeLeft = signal(this.totalSeconds);
  started = signal(false);
  finished = signal(false);
  bestScores = signal<any[]>([]);
  loading = signal(false);

  private timerHandle: any = null;
  userAnswer = '';

  ngOnInit(): void { this.loadBest(); }

  ngOnDestroy(): void { this.stopTimer(); }

  loadBest(): void {
    this.extras.bestDrillScores().subscribe({
      next: list => this.bestScores.set(list),
      error: () => {}
    });
  }

  start(): void {
    this.loading.set(true);
    // Pull a pool: first grab all categories, pull up to 60 questions total from random ones
    this.categoryService.list().subscribe({
      next: cats => {
        if (cats.length === 0) {
          this.loading.set(false);
          return;
        }
        // Shuffle and take from each
        const shuffled = [...cats].sort(() => Math.random() - 0.5);
        const perCat = Math.max(1, Math.ceil(60 / shuffled.length));
        const promises = shuffled.map(c =>
          new Promise<DrillQ[]>(resolve => {
            this.questionService.listByCategory(c.id).subscribe({
              next: qs => {
                const picks = qs
                  .filter(q => ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'IDENTIFICATION'].includes(q.type))
                  .sort(() => Math.random() - 0.5)
                  .slice(0, perCat)
                  .map(q => ({
                    id: q.id, categoryId: c.id, text: q.text, type: q.type,
                    choices: q.choices, correctAnswerText: q.correctAnswerText,
                    acceptedAnswers: q.acceptedAnswers
                  } as DrillQ));
                resolve(picks);
              },
              error: () => resolve([])
            });
          })
        );
        Promise.all(promises).then(all => {
          const flat = all.flat().sort(() => Math.random() - 0.5).slice(0, 60);
          if (flat.length === 0) { this.loading.set(false); return; }
          this.pool.set(flat);
          this.loading.set(false);
          this.started.set(true);
          this.timeLeft.set(this.totalSeconds);
          this.startTimer();
        });
      },
      error: () => this.loading.set(false)
    });
  }

  private startTimer(): void {
    this.timerHandle = setInterval(() => {
      const t = this.timeLeft() - 1;
      this.timeLeft.set(t);
      if (t <= 0) this.finish();
    }, 1000);
  }
  private stopTimer(): void { if (this.timerHandle) { clearInterval(this.timerHandle); this.timerHandle = null; } }

  current(): DrillQ | null {
    const p = this.pool();
    return p[this.currentIdx()] ?? null;
  }

  pickChoice(correct: boolean): void {
    this.attempted.update(n => n + 1);
    if (correct) this.correct.update(n => n + 1);
    this.next();
  }

  pickTF(answer: boolean): void {
    const q = this.current();
    if (!q) return;
    const isCorrect = ('' + answer).toLowerCase() === (q.correctAnswerText ?? '').toLowerCase();
    this.attempted.update(n => n + 1);
    if (isCorrect) this.correct.update(n => n + 1);
    this.next();
  }

  submitId(): void {
    const q = this.current();
    if (!q) return;
    const g = this.userAnswer.trim().toLowerCase();
    if (!g) return;
    const accept = [q.correctAnswerText, ...(q.acceptedAnswers ?? [])]
      .filter(Boolean)
      .map(s => s!.trim().toLowerCase());
    const isCorrect = accept.includes(g);
    this.attempted.update(n => n + 1);
    if (isCorrect) this.correct.update(n => n + 1);
    this.userAnswer = '';
    this.next();
  }

  skip(): void { this.attempted.update(n => n + 1); this.next(); }

  private next(): void {
    const nextIdx = this.currentIdx() + 1;
    if (nextIdx >= this.pool().length) this.finish();
    else this.currentIdx.set(nextIdx);
  }

  private finish(): void {
    this.stopTimer();
    this.finished.set(true);
    this.extras.saveDrillScore({
      correctCount: this.correct(),
      totalAnswered: this.attempted(),
      durationSeconds: this.totalSeconds - this.timeLeft()
    }).subscribe({
      next: () => this.loadBest(),
      error: () => {}
    });
  }

  reset(): void {
    this.stopTimer();
    this.pool.set([]);
    this.currentIdx.set(0);
    this.correct.set(0);
    this.attempted.set(0);
    this.timeLeft.set(this.totalSeconds);
    this.started.set(false);
    this.finished.set(false);
    this.userAnswer = '';
  }

  md(text: string | null | undefined): string {
    return this.markdown.render(text);
  }

}