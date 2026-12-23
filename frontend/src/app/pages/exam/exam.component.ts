import { Component, HostListener, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ImageCarouselComponent } from '../../components/image-carousel/image-carousel.component';
import { AssetUrlPipe } from '../../pipes/asset-url.pipe';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ExamService } from '../../services/exam.service';
import { QuestionService } from '../../services/question.service';
import { CategoryService } from '../../services/category.service';
import { MarkdownService } from '../../services/markdown.service';
import { ReportService } from '../../services/report.service';
import { ToastService } from '../../services/toast.service';
import { TtsService } from '../../services/tts.service';
import { StudyTrackerService } from '../../services/study-tracker.service';
import {
  AnswerResult,
  ExamMode,
  ExamSessionDto,
  MatchItemDto,
  OrderingItemDto,
  QuestionDto,
  SubmitAnswerRequest
} from '../../models/exam.model';

@Component({
  selector: 'app-exam',
  standalone: true,
  imports: [CommonModule, ImageCarouselComponent, FormsModule, AssetUrlPipe],
  templateUrl: './exam.component.html',
  styleUrl: './exam.component.scss'
})
export class ExamComponent implements OnInit, OnDestroy {
  /** Auto-focus the primary text input whenever the current question changes.
   *  Runs after Angular has rendered the new DOM. */
  constructor() {
    effect(() => {
      const q = this.currentQuestion();
      if (!q || this.result() !== null || this.finished()) return;
      // Defer so the new DOM is actually in place before we query it
      queueMicrotask(() => this.focusCurrentInput());
    });
  }

  private focusCurrentInput(): void {
    const el = document.querySelector<HTMLElement>(
      '.exam .identification input, .exam textarea, .exam .cloze-input'
    );
    if (el) el.focus();
  }

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly examService = inject(ExamService);
  private readonly questionService = inject(QuestionService);
  private readonly categoryService = inject(CategoryService);
  private readonly markdown = inject(MarkdownService);
  private readonly reportService = inject(ReportService);
  private readonly toastService = inject(ToastService);
  readonly tts = inject(TtsService);
  private readonly studyTracker = inject(StudyTrackerService);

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

  // --- CLOZE state: array of per-blank user inputs (one entry per '___') ---
  clozeAnswers = signal<string[]>([]);

  // Favorite status per question id in this exam
  favoriteMap = signal<Map<number, boolean>>(new Map());

  /** Results map: questionId → the AnswerResult shown as feedback. */
  resultByQ = signal<Map<number, AnswerResult>>(new Map());
  mistakeHistory = signal<Map<number, { wrong: number; total: number }>>(new Map());
  /** Side panel open/closed */
  panelOpen = signal(false);

  /** Flag set during the "offer resume?" prompt so we don't race. */
  resumeChecked = signal(false);

  // --- ORDERING state: current order of items as the user has arranged them ---
  orderingOrder = signal<OrderingItemDto[]>([]);

  result = signal<AnswerResult | null>(null);
  correctCount = signal(0);
  perQuestionTimeLeft = signal<number | null>(null);
  private perQuestionTimer: any = null;
  pointsEarnedTotal = signal(0);
  finished = signal(false);

  /** Question IDs from this session where the user didn't get full credit. */
  wrongQuestionIds = () => {
    const sess = this.session();
    if (!sess) return [];
    const results = this.resultByQ();
    const wrong: number[] = [];
    for (const q of sess.questions) {
      const r = results.get(q.id);
      // If never answered OR earned less than possible, treat as wrong
      if (!r || r.pointsEarned < r.pointsPossible) {
        wrong.push(q.id);
      }
    }
    return wrong;
  };

  wrongCount = () => this.wrongQuestionIds().length;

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

  /** 0–1 progress through the exam, counting the currently-shown question as in flight. */
  readonly progressFraction = computed(() => {
    const s = this.session();
    if (!s || s.questions.length === 0) return 0;
    return (this.currentIndex() + 1) / s.questions.length;
  });

  /** Running accuracy — green when hot, amber when mixed, red when low. */
  readonly runningAccuracy = computed(() => {
    const answered = this.currentIndex() + (this.result() ? 1 : 0);
    if (answered === 0) return 1;
    return this.correctCount() / answered;
  });

  readonly timerLow = computed(() => {
    const s = this.secondsRemaining();
    return s !== null && s <= 60 && s > 0;
  });

  /** True when the finished exam is a flawless run — triggers the celebration. */
  readonly isPerfectScore = computed(() => {
    const s = this.session();
    if (!s || !this.finished()) return false;
    const possible = Number(s.pointsPossible);
    return possible > 0 && this.pointsEarnedTotal() >= possible;
  });

  /** Confetti bits: fixed count, randomized color/offset/delay for a quick burst. */
  readonly confettiBits = Array.from({ length: 40 }, (_, i) => {
    const colors = ['#f472b6', '#fbbf24', '#38bdf8', '#34d399', '#c084fc', '#f87171'];
    return {
      left: `${(i * 97) % 100}%`,
      bg: colors[i % colors.length],
      dx: `${((i * 17) % 200) - 100}px`,
      delay: `${(i * 23) % 400}ms`
    };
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
    const rawCategoryId = this.route.snapshot.paramMap.get('categoryId');
    const mode = this.route.snapshot.paramMap.get('mode') as ExamMode;
    const preloadFlag = this.route.snapshot.queryParamMap.get('preloadSession') === '1';
    if (preloadFlag) {
      try {
        const raw = sessionStorage.getItem('interleaved-session');
        if (raw) {
          const session = JSON.parse(raw);
          sessionStorage.removeItem('interleaved-session');
          this.session.set(session);
          this.loading.set(false);
          this.initTimer(session);
          this.initPerQuestionState();
          this.studyTracker.start();
          return;
        }
      } catch {}
    }
    const flagged = this.route.snapshot.queryParamMap.get('flagged') === '1';
    const retakeSessionId = this.route.snapshot.queryParamMap.get('retake');
    const retryHardest = this.route.snapshot.queryParamMap.get('retryHardest') === '1';

    if (!rawCategoryId || (mode !== 'PRACTICE' && mode !== 'ACTUAL' && mode !== 'SIMULATION' && mode !== 'INTERLEAVED' && mode !== 'LEECH_REVIEW')) {
      this.router.navigate(['/categories']);
      return;
    }

    // Special sentinel "all" means cross-category — only valid with flagged=1
    const categoryId: number | null = rawCategoryId === 'all' ? null : Number(rawCategoryId);

    const limitParam = this.route.snapshot.queryParamMap.get('limit');
    const questionLimit = limitParam ? Number(limitParam) : undefined;

    const onStarted = (s: ExamSessionDto) => {
      this.session.set(s);
      this.loading.set(false);
      this.initTimer(s);

      // Offer resume if a snapshot exists for this category + mode
      const key = String(s.categoryId ?? 'all');
      try {
        const raw = localStorage.getItem(this.storageKey(key, s.mode));
        if (raw) {
          const data = JSON.parse(raw);
          const savedIdx = Number(data.currentIndex) || 0;
          if (savedIdx > 0 && savedIdx < s.questions.length) {
            const resume = confirm(
              `You have an unfinished ${s.mode.toLowerCase()} exam in "${s.categoryName}"\n` +
              `at question ${savedIdx + 1} of ${s.questions.length}.\n\n` +
              `Resume where you left off?`
            );
            if (resume) this.tryResume(key, s.mode, s.questions.length);
            else this.clearPersisted(key, s.mode);
          }
        }
      } catch { /* ignore */ }

      this.initPerQuestionState();
      this.studyTracker.start();
      if (s.categoryId != null) this.loadMistakeHistoryForCategory(s.categoryId);
    };
    const onError = (err: any) => {
      this.loading.set(false);
      this.error.set(err?.error?.message ?? 'Could not start the exam.');
    };

    if (retryHardest) {
      // Read the pre-fetched IDs from sessionStorage (set by Categories page's retryHardest buttons)
      try {
        const raw = sessionStorage.getItem('retryIds');
        sessionStorage.removeItem('retryIds');
        if (!raw) {
          this.loading.set(false);
          this.error.set('Retry session expired. Go back to Categories and tap the 🔥 button again.');
          return;
        }
        const parsed = JSON.parse(raw) as { categoryId: number | null; ids: number[] };
        if (!parsed.ids || parsed.ids.length === 0) {
          this.loading.set(false);
          this.error.set('No questions to retry.');
          return;
        }
        // Pick any category id — since questionIds filter is authoritative, use the first question's category.
        // The backend accepts categoryId: the categories.component code passed either an id or null (all).
        const effectiveCategoryId = parsed.categoryId ?? categoryId;
        this.examService.start({
          categoryId: effectiveCategoryId as number,  // null allowed by backend for cross-category
          mode: 'PRACTICE',
          questionIds: parsed.ids,
        } as any).subscribe({ next: onStarted, error: onError });
      } catch (e) {
        this.loading.set(false);
        this.error.set('Could not start retry session');
      }
    } else if (retakeSessionId) {
      // Fetch the original session's detail, extract missed-question IDs, start with them.
      this.examService.sessionDetail(Number(retakeSessionId)).subscribe({
        next: detail => {
          const missedIds = detail.answers
            .filter(a => Number(a.pointsEarned) < Number(a.pointsPossible))
            .map(a => a.questionId);
          if (missedIds.length === 0) {
            this.loading.set(false);
            this.error.set('Nothing to retake — you got everything right in that session.');
            return;
          }
          this.examService.start({
            categoryId,
            mode: 'PRACTICE',           // retakes are always practice
            questionIds: missedIds
          }).subscribe({ next: onStarted, error: onError });
        },
        error: onError
      });
    } else {
      this.examService.start({ categoryId, mode, questionLimit, favoritesOnly: flagged })
        .subscribe({ next: onStarted, error: onError });
    }
  }

  submitAnswer(): void {
    const q = this.currentQuestion();
    const s = this.session();
    if (!q || !s) return;
    // Guard: if this question was already submitted, don't re-submit.
    // Without this, navigating back and clicking Submit again inflated correctCount.
    if (this.resultByQ().has(q.id)) return;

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
      case 'CLOZE':
        payload.textAnswers = this.clozeAnswers().map(x => (x ?? '').trim());
        if (payload.textAnswers.every(x => x.length === 0)) return;
        break;
      case 'ORDERING':
        payload.orderedItemIds = this.orderingOrder().map(i => i.id);
        break;
    }

    this.examService.submitAnswer(payload).subscribe({
      next: r => {
        this.result.set(r);
        if (r.correct) this.correctCount.update(c => c + 1);
        this.pointsEarnedTotal.update(p => +(p + Number(r.pointsEarned)).toFixed(2));
        const m = new Map(this.resultByQ()); m.set(payload.questionId, r); this.resultByQ.set(m);
        this.persistProgress();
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

  /** Jump to any question index; preserves answered feedback via resultByQ. */
  jumpTo(index: number): void {
    const s = this.session();
    if (!s || index < 0 || index >= s.questions.length) return;
    this.currentIndex.set(index);
    // Clear in-progress inputs; restore result if this one was already answered
    this.selectedChoiceId.set(null);
    this.selectedChoiceIds.set(new Set());
    this.textAnswer.set('');
    this.enumerationText.set('');
    this.trueFalseValue.set(null);
    this.matches.set(new Map());
    this.draggingItemId.set(null);
    this.clozeAnswers.set([]);
    this.orderingOrder.set([]);
    const q = s.questions[index];
    const prev = this.resultByQ().get(q.id);
    this.result.set(prev ?? null);
    this.initPerQuestionState();
    this.panelOpen.set(false);
  }

  /** For the side panel: 'done' if answered, 'current' if active, else 'pending'. */
  questionStatus(i: number): 'done' | 'current' | 'pending' {
    const s = this.session(); if (!s) return 'pending';
    if (i === this.currentIndex()) return 'current';
    const q = s.questions[i];
    return this.resultByQ().has(q.id) ? 'done' : 'pending';
  }

  /** True if the user got that already-answered question right. */
  wasCorrect(i: number): boolean {
    const s = this.session(); if (!s) return false;
    const r = this.resultByQ().get(s.questions[i].id);
    return !!r?.correct;
  }

  next(): void {
    const s = this.session();
    if (!s) return;

    const isLast = this.currentIndex() === s.questions.length - 1;
    if (isLast) { this.finish(); return; }

    this.currentIndex.update(i => i + 1);
    this.persistProgress();
    this.selectedChoiceId.set(null);
    this.selectedChoiceIds.set(new Set());
    this.textAnswer.set('');
    this.enumerationText.set('');
    this.trueFalseValue.set(null);
    this.matches.set(new Map());
    this.draggingItemId.set(null);
    this.clozeAnswers.set([]);
    this.orderingOrder.set([]);
    this.result.set(null);
    this.initPerQuestionState();
  }

  /** Set up state for the CURRENT question (CLOZE blank array, ORDERING shuffled list). */
  initPerQuestionState(): void {
    const q = this.currentQuestion();
    if (!q) return;
    if (q.type === 'CLOZE') {
      const n = q.clozeBlankCount ?? 0;
      if (n > 0 && this.clozeAnswers().length !== n) {
        this.clozeAnswers.set(Array.from({ length: n }, () => ''));
      }
    } else if (q.type === 'ORDERING') {
      // Items come pre-shuffled from the server; keep as initial order
      this.orderingOrder.set((q.orderingItems ?? []).slice());
    }
  }

  private finish(): void {
    const s = this.session();
    if (!s) return;

    this.stopTimer();
    this.finished.set(true);
    this.clearPersisted(String(s.categoryId ?? 'all'), s.mode);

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
      case 'CLOZE':
        return this.clozeAnswers().some(x => (x ?? '').trim().length > 0);
      case 'ORDERING':
        return this.orderingOrder().length === (q.orderingItems?.length ?? 0);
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

  // ===== Auto-save =====

  /** LocalStorage key for the current in-flight exam, scoped per category + mode. */
  private storageKey(categoryId: string, mode: string): string {
    return `exam-progress-${categoryId}-${mode}`;
  }

  /** Snapshot the tracker counters so a refresh doesn't lose your running tally. */
  private persistProgress(): void {
    const s = this.session();
    if (!s || this.finished()) return;
    const key = this.storageKey(String(s.categoryId ?? 'all'), s.mode);
    const payload = {
      sessionId: s.sessionId,
      currentIndex: this.currentIndex(),
      correctCount: this.correctCount(),
      pointsEarnedTotal: this.pointsEarnedTotal(),
      savedAt: new Date().toISOString()
    };
    try { localStorage.setItem(key, JSON.stringify(payload)); } catch {}
  }

  private clearPersisted(categoryId: string, mode: string): void {
    try { localStorage.removeItem(this.storageKey(categoryId, mode)); } catch {}
  }

  /** Hydrate counters from a persisted snapshot. Returns true if restored. */
  private tryResume(categoryId: string, mode: string, questionCount: number): boolean {
    try {
      const raw = localStorage.getItem(this.storageKey(categoryId, mode));
      if (!raw) return false;
      const data = JSON.parse(raw);
      // Clamp to the current question count in case the bank changed
      const idx = Math.min(Number(data.currentIndex) || 0, Math.max(0, questionCount - 1));
      this.currentIndex.set(idx);
      this.correctCount.set(Number(data.correctCount) || 0);
      this.pointsEarnedTotal.set(Number(data.pointsEarnedTotal) || 0);
      return true;
    } catch { return false; }
  }

  // ===== Keyboard shortcuts =====
  @HostListener('document:keydown', ['$event'])
  handleKeydown(ev: KeyboardEvent): void {
    // Don't steal typing in inputs/textareas
    const t = ev.target as HTMLElement | null;
    const tag = (t?.tagName ?? '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || t?.isContentEditable) return;

    if (this.finished() || this.loading()) return;
    const q = this.currentQuestion();
    if (!q) return;

    // When feedback is showing, Enter / ArrowRight / N advances to next question.
    if (this.result() !== null) {
      if (ev.key === 'Enter' || ev.key === 'ArrowRight' || ev.key === 'n' || ev.key === 'N') {
        ev.preventDefault();
        this.next();
      }
      return;
    }

    switch (q.type) {
      case 'MULTIPLE_CHOICE': {
        const i = this.digitKeyIndex(ev.key);
        if (i !== null && i < q.choices.length) {
          this.selectedChoiceId.set(q.choices[i].id);
          ev.preventDefault();
        }
        break;
      }
      case 'MULTI_SELECT': {
        const i = this.digitKeyIndex(ev.key);
        if (i !== null && i < q.choices.length) {
          this.toggleChoice(q.choices[i].id);
          ev.preventDefault();
        }
        break;
      }
      case 'TRUE_FALSE': {
        if (ev.key === 't' || ev.key === 'T') { this.trueFalseValue.set('true');  ev.preventDefault(); }
        if (ev.key === 'f' || ev.key === 'F') { this.trueFalseValue.set('false'); ev.preventDefault(); }
        break;
      }
    }

    // Universal: Enter submits, S stars, Esc gives up (no-op if on first q)
    if (ev.key === 'Enter' && this.canSubmit()) {
      ev.preventDefault();
      this.submitAnswer();
    } else if (ev.key === 's' || ev.key === 'S' || ev.key === '*') {
      ev.preventDefault();
      this.toggleFavoriteCurrent();
    }
  }

  private digitKeyIndex(key: string): number | null {
    if (key >= '1' && key <= '9') return Number(key) - 1;
    return null;
  }

  ngOnDestroy(): void {
    this.stopTimer();
    this.studyTracker.stop();
  }

  // ===== Favorite / flag during exam =====
  isFavorite(questionId: number | undefined): boolean {
    if (questionId == null) return false;
    return this.favoriteMap().get(questionId) ?? false;
  }
  toggleFavoriteCurrent(): void {
    const q = this.currentQuestion();
    if (!q) return;
    const next = !this.isFavorite(q.id);
    this.questionService.setFavorite(q.id, next).subscribe({
      next: () => {
        const m = new Map(this.favoriteMap());
        m.set(q.id, next);
        this.favoriteMap.set(m);
      },
      error: err => this.error.set(err?.error?.message ?? 'Could not update favorite.')
    });
  }

  // ===== ORDERING drag-and-drop =====
  onOrderingDragStart(event: DragEvent, index: number): void {
    if (this.result() !== null) return;
    event.dataTransfer?.setData('text/plain', String(index));
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  }
  onOrderingDragOver(event: DragEvent): void {
    if (this.result() !== null) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  }
  onOrderingDrop(event: DragEvent, targetIndex: number): void {
    if (this.result() !== null) return;
    event.preventDefault();
    const raw = event.dataTransfer?.getData('text/plain');
    const fromIndex = raw ? Number(raw) : -1;
    if (fromIndex < 0 || fromIndex === targetIndex) return;
    const list = this.orderingOrder().slice();
    const [moved] = list.splice(fromIndex, 1);
    list.splice(targetIndex, 0, moved);
    this.orderingOrder.set(list);
  }

  isOrderingPosCorrect(item: OrderingItemDto, index: number): boolean {
    return item.correctPosition === index;
  }

  /** Split CLOZE question text by '___' into text segments. There are (N+1) segments for N blanks. */
  clozeSegments(text: string): string[] {
    if (!text) return [''];
    return text.split(/_{3,}/);
  }

  setClozeAnswer(index: number, value: string): void {
    const arr = this.clozeAnswers().slice();
    while (arr.length <= index) arr.push('');
    arr[index] = value;
    this.clozeAnswers.set(arr);
  }

  md(text: string | null | undefined): string {
    return this.markdown.render(text);
  }

  openReportDialog(questionId: number): void {
    const reason = window.prompt('Report this question — what\'s wrong?\n\nType one of: TYPO, WRONG_ANSWER, UNCLEAR, OUTDATED, OTHER');
    if (!reason) return;
    const normalized = reason.trim().toUpperCase();
    const allowed = ['TYPO', 'WRONG_ANSWER', 'UNCLEAR', 'OUTDATED', 'OTHER'];
    const finalReason = allowed.includes(normalized) ? normalized : 'OTHER';
    const details = window.prompt('Optional: any extra details?') || null;
    this.reportService.submit(questionId, { reason: finalReason, details }).subscribe({
      next: () => this.toastService.success('🚩 Report submitted — thanks!'),
      error: () => this.toastService.error('Could not submit report.')
    });
  }

  loadMistakeHistoryForCategory(categoryId: number): void {
    this.categoryService.mistakeStats(categoryId).subscribe({
      next: stats => {
        const m = new Map<number, { wrong: number; total: number }>();
        for (const s of stats) m.set(s.questionId, { wrong: s.timesWrong, total: s.timesAnswered });
        this.mistakeHistory.set(m);
      },
      error: () => {}
    });
  }

  historyFor(questionId: number): { wrong: number; total: number } | null {
    return this.mistakeHistory().get(questionId) ?? null;
  }

  speakCurrent(): void {
    const q = this.currentQuestion(); if (!q) return;
    if (this.tts.speaking()) this.tts.stop(); else this.tts.speak(q.text);
  }

  resetPerQuestionTimer(): void {
    if (this.perQuestionTimer) { clearInterval(this.perQuestionTimer); this.perQuestionTimer = null; }
    const s = this.session();
    if (!s || !s.perQuestionSeconds || s.perQuestionSeconds <= 0) {
      this.perQuestionTimeLeft.set(null);
      return;
    }
    this.perQuestionTimeLeft.set(s.perQuestionSeconds);
    this.perQuestionTimer = setInterval(() => {
      const t = (this.perQuestionTimeLeft() ?? 0) - 1;
      this.perQuestionTimeLeft.set(t);
      if (t <= 0) {
        clearInterval(this.perQuestionTimer);
        this.perQuestionTimer = null;
        // Auto-skip when time's up — submit if answered, otherwise just move on
        if (this.result() === null) {
          // Flag a no-answer: just move to next question
          this.next();
        }
      }
    }, 1000);
  }

  goHome(): void { this.router.navigate(['/categories']); }
  goHistory(): void { this.router.navigate(['/history']); }

  /** Start a new practice session with only the wrong questions from this one. */
  retryWrong(): void {
    const sess = this.session();
    const ids = this.wrongQuestionIds();
    if (!sess || ids.length === 0) return;
    // Clear current state + restart
    this.finished.set(false);
    this.loading.set(true);
    this.resultByQ.set(new Map());
    this.currentIndex.set(0);
    this.result.set(null);
    this.favoriteMap.set(new Map());

    this.examService.start({
      categoryId: sess.categoryId,
      mode: 'PRACTICE',
      questionIds: ids,
    }).subscribe({
      next: newSess => {
        this.session.set(newSess);
        this.initPerQuestionState();
        this.studyTracker.start();
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(err?.error?.message ?? 'Could not start retry');
      }
    });
  }

  /** Start a new practice session with the user's most-wronged questions in this category. */
  retryMostWronged(): void {
    const sess = this.session();
    if (!sess) return;
    this.loading.set(true);
    this.categoryService.mostWrongedInCategory(sess.categoryId, 20).subscribe({
      next: ids => {
        if (ids.length === 0) {
          this.loading.set(false);
          this.error.set('No historical mistakes recorded yet in this category.');
          return;
        }
        this.finished.set(false);
        this.resultByQ.set(new Map());
        this.currentIndex.set(0);
        this.result.set(null);
        this.favoriteMap.set(new Map());
        this.examService.start({
          categoryId: sess.categoryId,
          mode: 'PRACTICE',
          questionIds: ids,
        }).subscribe({
          next: newSess => {
            this.session.set(newSess);
            this.initPerQuestionState();
            this.studyTracker.start();
            this.loading.set(false);
          },
          error: err => {
            this.loading.set(false);
            this.error.set(err?.error?.message ?? 'Could not start retry');
          }
        });
      },
      error: err => {
        this.loading.set(false);
        this.error.set(err?.error?.message ?? 'Could not load most-wronged questions');
      }
    });
  }
}
