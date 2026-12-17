import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ExamService } from '../../services/exam.service';
import {
  AnswerResult,
  ExamMode,
  ExamSessionDto,
  MatchItemDto,
  QuestionDto,
  SubmitAnswerRequest
} from '../../models/exam.model';

@Component({
  selector: 'app-exam',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './exam.component.html',
  styleUrl: './exam.component.scss'
})
export class ExamComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly examService = inject(ExamService);

  session = signal<ExamSessionDto | null>(null);
  currentIndex = signal(0);
  loading = signal(true);
  error = signal<string | null>(null);

  // Per-question state
  selectedChoiceId = signal<number | null>(null);
  selectedChoiceIds = signal<Set<number>>(new Set());
  textAnswer = signal<string>('');
  enumerationText = signal<string>('');
  trueFalseValue = signal<string | null>(null);
  /** Map leftId → the MatchItem the user has dropped onto that slot. */
  matches = signal<Map<number, MatchItemDto>>(new Map());
  /** The id currently being dragged (from the pool or from a slot). */
  draggingItemId = signal<number | null>(null);

  result = signal<AnswerResult | null>(null);
  correctCount = signal(0);
  pointsEarnedTotal = signal(0);
  finished = signal(false);

  /** Milliseconds remaining before the exam auto-submits. null = no timer. */
  secondsRemaining = signal<number | null>(null);
  /** True once the server (or client fallback) has forced completion from the timer. */
  timeExpired = signal(false);
  private tickHandle: ReturnType<typeof setInterval> | null = null;
  private expiresAtMs: number | null = null;

  readonly timerDisplay = computed<string | null>(() => {
    const s = this.secondsRemaining();
    if (s === null) return null;
    const clamped = Math.max(0, s);
    const m = Math.floor(clamped / 60);
    const sec = clamped % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  });

  readonly timerLow = computed(() => {
    const s = this.secondsRemaining();
    return s !== null && s <= 60 && s > 0;
  });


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

  /** For MATCHING: right-items not yet dropped on a slot. */
  readonly availableRightItems = computed<MatchItemDto[]>(() => {
    const q = this.currentQuestion();
    if (!q || q.type !== 'MATCHING' || !q.rightItems) return [];
    const placedIds = new Set<number>();
    for (const item of this.matches().values()) placedIds.add(item.id);
    return q.rightItems.filter(ri => !placedIds.has(ri.id));
  });

  ngOnInit(): void {
    const categoryId = Number(this.route.snapshot.paramMap.get('categoryId'));
    const mode = this.route.snapshot.paramMap.get('mode') as ExamMode;

    if (!categoryId || (mode !== 'PRACTICE' && mode !== 'ACTUAL')) {
      this.router.navigate(['/categories']);
      return;
    }

    const limitParam = this.route.snapshot.queryParamMap.get('limit');
    const questionLimit = limitParam ? Number(limitParam) : undefined;

    this.examService.start({ categoryId, mode, questionLimit }).subscribe({
      next: s => { this.session.set(s); this.loading.set(false); this.initTimer(s); },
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

    const payload: SubmitAnswerRequest = {
      sessionId: s.sessionId,
      questionId: q.id
    };

    switch (q.type) {
      case 'MULTIPLE_CHOICE':
        if (this.selectedChoiceId() == null) return;
        payload.choiceId = this.selectedChoiceId()!;
        break;
      case 'MULTI_SELECT':
        if (this.selectedChoiceIds().size === 0) return;
        payload.choiceIds = Array.from(this.selectedChoiceIds());
        break;
      case 'IDENTIFICATION':
        if (!this.textAnswer().trim()) return;
        payload.textAnswer = this.textAnswer();
        break;
      case 'TRUE_FALSE':
        if (!this.trueFalseValue()) return;
        payload.textAnswer = this.trueFalseValue()!;
        break;
      case 'ENUMERATION':
        const items = this.enumerationText()
          .split('\n').map(x => x.trim()).filter(x => x.length > 0);
        if (items.length === 0) return;
        payload.textAnswers = items;
        break;
      case 'MATCHING':
        payload.matchPairs = Array.from(this.matches().entries())
          .map(([leftId, right]) => ({ leftId, rightId: right.id }));
        break;
    }

    this.examService.submitAnswer(payload).subscribe({
      next: r => {
        this.result.set(r);
        if (r.correct) this.correctCount.update(c => c + 1);
        this.pointsEarnedTotal.update(p => +(p + Number(r.pointsEarned)).toFixed(2));
      },
      error: err => {
        if (err?.status === 409 && !this.finished()) {
          this.handleTimeExpired();
          return;
        }
        this.error.set(err?.error?.message ?? 'Could not submit answer.');
      }
    });
  }

  next(): void {
    const s = this.session();
    if (!s) return;

    const isLast = this.currentIndex() === s.questions.length - 1;
    if (isLast) { this.finish(); return; }

    this.currentIndex.update(i => i + 1);
    this.selectedChoiceId.set(null);
    this.selectedChoiceIds.set(new Set());
    this.textAnswer.set('');
    this.enumerationText.set('');
    this.trueFalseValue.set(null);
    this.matches.set(new Map());
    this.draggingItemId.set(null);
    this.result.set(null);
  }

  private finish(): void {
    const s = this.session();
    if (!s) return;

    this.stopTimer();
    this.finished.set(true);

    if (s.sessionId != null) {
      this.examService.complete(s.sessionId).subscribe();
    }
  }

  toggleChoice(choiceId: number): void {
    const current = new Set(this.selectedChoiceIds());
    if (current.has(choiceId)) current.delete(choiceId);
    else current.add(choiceId);
    this.selectedChoiceIds.set(current);
  }

  isChoiceSelected(choiceId: number): boolean { return this.selectedChoiceId() === choiceId; }
  isChoiceInMultiSelected(choiceId: number): boolean { return this.selectedChoiceIds().has(choiceId); }
  isChoiceCorrect(choiceId: number): boolean {
    const r = this.result();
    return !!(r && r.correctChoiceIds && r.correctChoiceIds.includes(choiceId));
  }

  // ===== MATCHING drag-and-drop =====

  onDragStart(event: DragEvent, itemId: number): void {
    if (this.result() !== null) return;
    this.draggingItemId.set(itemId);
    event.dataTransfer?.setData('text/plain', String(itemId));
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  }

  onDragEnd(): void {
    this.draggingItemId.set(null);
  }

  onDragOver(event: DragEvent): void {
    if (this.result() !== null) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  }

  onDropOnSlot(event: DragEvent, leftId: number): void {
    if (this.result() !== null) return;
    event.preventDefault();
    const q = this.currentQuestion();
    if (!q || q.type !== 'MATCHING' || !q.rightItems) return;

    const itemIdStr = event.dataTransfer?.getData('text/plain');
    const itemId = itemIdStr ? Number(itemIdStr) : this.draggingItemId();
    if (itemId == null) return;

    const item = q.rightItems.find(ri => ri.id === itemId);
    if (!item) return;

    const newMatches = new Map(this.matches());
    // Remove from any slot that currently holds this item
    for (const [slotId, held] of newMatches.entries()) {
      if (held.id === itemId) newMatches.delete(slotId);
    }
    newMatches.set(leftId, item);
    this.matches.set(newMatches);
    this.draggingItemId.set(null);
  }

  onDropOnPool(event: DragEvent): void {
    if (this.result() !== null) return;
    event.preventDefault();

    const itemIdStr = event.dataTransfer?.getData('text/plain');
    const itemId = itemIdStr ? Number(itemIdStr) : this.draggingItemId();
    if (itemId == null) return;

    const newMatches = new Map(this.matches());
    for (const [slotId, held] of newMatches.entries()) {
      if (held.id === itemId) newMatches.delete(slotId);
    }
    this.matches.set(newMatches);
    this.draggingItemId.set(null);
  }

  getMatch(leftId: number): MatchItemDto | undefined {
    return this.matches().get(leftId);
  }

  isSlotCorrect(leftId: number): boolean {
    const match = this.matches().get(leftId);
    return !!match && match.id === leftId;
  }

  isSlotWrong(leftId: number): boolean {
    const match = this.matches().get(leftId);
    return !!match && match.id !== leftId;
  }

  canSubmit(): boolean {
    const q = this.currentQuestion();
    if (!q) return false;
    switch (q.type) {
      case 'MULTIPLE_CHOICE': return this.selectedChoiceId() != null;
      case 'MULTI_SELECT': return this.selectedChoiceIds().size > 0;
      case 'IDENTIFICATION': return !!this.textAnswer().trim();
      case 'TRUE_FALSE': return !!this.trueFalseValue();
      case 'ENUMERATION':
        return this.enumerationText().split('\n').some(x => x.trim().length > 0);
      case 'MATCHING':
        return !!q.leftItems && this.matches().size === q.leftItems.length;
    }
  }

  // ===== timer =====

  private initTimer(s: any): void {
    if (!s || !s.expiresAt) return;
    this.expiresAtMs = new Date(s.expiresAt).getTime();
    this.updateSecondsRemaining();
    this.tickHandle = setInterval(() => this.updateSecondsRemaining(), 1000);
  }

  private updateSecondsRemaining(): void {
    if (this.expiresAtMs == null) return;
    const diffMs = this.expiresAtMs - Date.now();
    const sec = Math.max(0, Math.floor(diffMs / 1000));
    this.secondsRemaining.set(sec);
    if (sec <= 0 && !this.finished()) {
      this.handleTimeExpired();
    }
  }

  private handleTimeExpired(): void {
    this.timeExpired.set(true);
    this.stopTimer();
    this.finish();
  }

  private stopTimer(): void {
    if (this.tickHandle != null) {
      clearInterval(this.tickHandle);
      this.tickHandle = null;
    }
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  goHome(): void { this.router.navigate(['/categories']); }
  goHistory(): void { this.router.navigate(['/history']); }
}
