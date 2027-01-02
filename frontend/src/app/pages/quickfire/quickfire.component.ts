import { Component, OnInit, OnDestroy, inject, signal, computed, ElementRef, ViewChildren, QueryList, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CategoryService } from '../../services/category.service';
import { QuestionService } from '../../services/question.service';
import { ExamService } from '../../services/exam.service';
import { Category } from '../../models/category.model';
import { QuestionDetail } from '../../models/question-detail.model';
import { ToastService } from '../../services/toast.service';
import { MarkdownService } from '../../services/markdown.service';

/** Normalize text for fuzzy matching: strip accents, lowercase, remove non-alphanumerics. */
function normalize(s: string): string {
  return (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '');
}

type Status = 'pending' | 'correct' | 'revealed';

interface Row {
  id: number;
  text: string;
  correctAnswerText: string | null;
  acceptedAnswers: string[];
  hint: string | null;
  input: string;
  status: Status;
  matchedWith: string | null;
  favorite: boolean;
}

@Component({
  selector: 'app-quickfire',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './quickfire.component.html',
  styleUrl: './quickfire.component.scss'
})
export class QuickFireComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly markdown = inject(MarkdownService);
  private readonly router = inject(Router);
  private readonly categoryService = inject(CategoryService);
  private readonly questionService = inject(QuestionService);
  private readonly examService = inject(ExamService);
  private readonly toasts = inject(ToastService);

  categoryId: number | 'all' = 0;
  category = signal<Category | null>(null);
  isAllMode = signal(false);
  loading = signal(true);
  sessionId = signal<number | null>(null);
  rows = signal<Row[]>([]);
  started = signal(false);
  finished = signal(false);

  // Timer
  timerPreset = signal<number>(0);  // 0 = untimed
  timeLeft = signal<number>(0);
  private timerHandle: any = null;

  // Length (question count) — 0 means ALL
  lengthPreset = signal<number>(0);
  readonly lengthOptions = [0, 10, 20, 30, 50, 100];

  readonly correctCount = computed(() => this.rows().filter(r => r.status === 'correct').length);
  favoritesOnly = signal<boolean>(this.readFavPref());
  allIdQuestions: Row[] = [];  // Cache the full ID-only list so we can re-filter on toggle

  readonly favoriteRowCount = computed(() => this.allIdQuestions.filter(r => r.favorite).length);

  readonly totalCount = computed(() => this.rows().length);
  readonly pendingCount = computed(() => this.rows().filter(r => r.status === 'pending').length);
  readonly correctRows = computed(() => this.rows().filter(r => r.status === 'correct'));
  readonly missedRows = computed(() => this.rows().filter(r => r.status === 'revealed'));
  readonly accuracyPct = computed(() => {
    const total = this.rows().length;
    return total === 0 ? 0 : Math.round((this.correctRows().length / total) * 100);
  });

  private readonly STORAGE_KEY = 'quickfire.favoritesOnly';
  private readFavPref(): boolean {
    try { return localStorage.getItem('quickfire.favoritesOnly') === '1'; }
    catch { return false; }
  }
  setFavoritesOnly(on: boolean): void {
    this.favoritesOnly.set(on);
    try { localStorage.setItem(this.STORAGE_KEY, on ? '1' : '0'); } catch {}
    this.applyFilter();
  }
  setLengthPreset(n: number): void {
    this.lengthPreset.set(n);
    this.applyFilter();
  }
  private applyFilter(): void {
    const base = this.allIdQuestions;
    const filtered = this.favoritesOnly() ? base.filter(r => r.favorite) : base;
    // Fresh shuffle on every filter change
    const shuffled = [...filtered].sort(() => Math.random() - 0.5);
    // Apply length cap
    const n = this.lengthPreset();
    const capped = (n > 0 && shuffled.length > n) ? shuffled.slice(0, n) : shuffled;
    this.rows.set(capped);
  }

  ngOnInit(): void {
    const raw = this.route.snapshot.paramMap.get('categoryId');
    const favoritesParam = this.route.snapshot.queryParamMap.get('favorites');

    // Special 'all' mode — aggregate favorited IDENTIFICATION questions across every category
    if (raw === 'all') {
      this.isAllMode.set(true);
      this.categoryId = 'all';

      // If ?ids=1,2,3 is present → load THOSE specific IDENTIFICATION questions
      const idsParam = this.route.snapshot.queryParamMap.get('ids');
      if (idsParam) {
        const ids = idsParam.split(',').map(s => Number(s)).filter(n => !isNaN(n));
        if (ids.length > 0) {
          this.category.set({
            id: 0,
            name: '🎯 Focused review',
            description: 'Specific questions from your filter',
            timeLimitMinutes: null, favorite: false, questionCount: 0, favoriteQuestionCount: 0,
            examDate: null, parentId: null, daysToExam: null, srsEnabled: false, perQuestionSeconds: null,
          } as any);
          this.favoritesOnly.set(false);   // disable fav-only for focused review
          this.loadSpecificIdentificationIds(ids);
          return;
        }
      }

      // Set a virtual category so the template's @if (category()) guard passes.
      this.category.set({
        id: 0,
        name: '⭐ All favorites',
        description: 'Favorited IDENTIFICATION questions across every category',
        timeLimitMinutes: null,
        favorite: false,
        questionCount: 0,
        favoriteQuestionCount: 0,
        examDate: null,
        parentId: null,
        daysToExam: null,
        srsEnabled: false,
        perQuestionSeconds: null,
      } as any);
      // Force favorites-only ON — this mode is specifically for favorited reviews
      this.setFavoritesOnly(true);
      this.loadAllFavoritedIdentification();
      return;
    }

    this.categoryId = Number(raw);
    if (favoritesParam === '1') this.setFavoritesOnly(true);
    else if (favoritesParam === '0') this.setFavoritesOnly(false);
    if (!this.categoryId) { this.router.navigate(['/categories']); return; }

    // Retake-missed from a previous QuickFire session? Narrow to missed IDs.
    const retakeMissedParam = this.route.snapshot.queryParamMap.get('retakeMissed');
    const retakeMissedSessionId = retakeMissedParam ? Number(retakeMissedParam) : null;

    this.categoryService.get(this.categoryId).subscribe({ next: c => this.category.set(c) });
    this.questionService.listByCategory(this.categoryId).subscribe({
      next: list => {
        const idQs = list.filter(q => q.type === 'IDENTIFICATION');
        const rows: Row[] = idQs.map(q => ({
          id: q.id,
          text: q.text,
          correctAnswerText: q.correctAnswerText,
          acceptedAnswers: q.acceptedAnswers ?? [],
          hint: q.hint,
          input: '',
          status: 'pending',
          matchedWith: null,
          favorite: !!q.favorite,
        }));
        // Cache full list for toggle re-filtering
        this.allIdQuestions = rows;

        if (retakeMissedSessionId) {
          // Load that session's missed question ids and restrict to them
          this.examService.sessionDetail(retakeMissedSessionId).subscribe({
            next: s => {
              const missedIds = new Set(
                s.answers
                  .filter(a => Number(a.pointsEarned) < Number(a.pointsPossible))
                  .map(a => a.questionId)
              );
              if (missedIds.size === 0) {
                this.toasts.info('Nothing to retry — you got everything right in that session.');
                this.applyFilter();
                this.loading.set(false);
                return;
              }
              // Narrow the cached list to just the missed ones so Favorites toggle still makes sense
              this.allIdQuestions = this.allIdQuestions.filter(r => missedIds.has(r.id));
              // Force favorites-off for a focused retry — but don't persist that override
              this.rows.set([...this.allIdQuestions].sort(() => Math.random() - 0.5));
              this.loading.set(false);
              this.toasts.success(`Retry mode: ${this.allIdQuestions.length} missed question${this.allIdQuestions.length === 1 ? '' : 's'}`);
            },
            error: () => {
              this.toasts.error('Could not load the session to retry — showing all questions instead.');
              this.applyFilter();
              this.loading.set(false);
            }
          });
        } else {
          // Normal path — apply favorites filter
          this.applyFilter();
          this.loading.set(false);
        }
      },
      error: () => { this.loading.set(false); this.toasts.error('Could not load questions'); }
    });
  }

  ngOnDestroy(): void { this.stopTimer(); }

  setTimerPreset(seconds: number): void { this.timerPreset.set(seconds); }

  /** Load a specific list of IDENTIFICATION question IDs — called when ?ids= is in the URL. */
  private loadSpecificIdentificationIds(ids: number[]): void {
    this.questionService.listByIds(ids).subscribe({
      next: list => {
        // Keep only IDENTIFICATION-type (QuickFire only supports typed answers)
        const idOnly = list.filter(q => q.type === 'IDENTIFICATION');
        const rows: Row[] = idOnly.map(q => ({
          id: q.id,
          text: q.text,
          correctAnswerText: q.correctAnswerText,
          acceptedAnswers: q.acceptedAnswers ?? [],
          hint: q.hint,
          input: '',
          status: 'pending',
          matchedWith: null,
          favorite: !!q.favorite,
        }));
        this.allIdQuestions = rows;
        this.applyFilter();
        this.loading.set(false);
        if (rows.length === 0) {
          this.toasts.info('No IDENTIFICATION-type questions in this selection — QuickFire only works with identification questions.');
        } else if (rows.length < ids.length) {
          this.toasts.info(`Showing ${rows.length} of ${ids.length} questions — others aren't identification-type.`);
        }
      },
      error: (err: any) => {
        this.loading.set(false);
        this.toasts.error(err?.error?.message ?? 'Could not load focused review questions');
      }
    });
  }

  /** Load all favorited IDENTIFICATION questions across every category (for /quickfire/all mode). */
  private loadAllFavoritedIdentification(): void {
    this.questionService.listFavoriteByType('IDENTIFICATION').subscribe({
      next: list => {
        const rows: Row[] = list.map(q => ({
          id: q.id,
          text: q.text,
          correctAnswerText: q.correctAnswerText,
          acceptedAnswers: q.acceptedAnswers ?? [],
          hint: q.hint,
          input: '',
          status: 'pending',
          matchedWith: null,
          favorite: !!q.favorite,
        }));
        this.allIdQuestions = rows;
        this.applyFilter();
        this.loading.set(false);
        if (rows.length === 0) {
          this.toasts.info('No favorited IDENTIFICATION questions yet — star some first.');
        }
      },
      error: (err: any) => {
        this.loading.set(false);
        const detail = err?.error?.message
          ? ` (${err.error.message})`
          : err?.status
            ? ` [HTTP ${err.status}: ${err.statusText || 'error'}]`
            : '';
        this.toasts.error('Could not load favorites' + detail);
        console.error('[QuickFire /all] load failed:', err);
      }
    });
  }

    start(): void {
    this.started.set(true);
    const preset = this.timerPreset();
    // Create a PRACTICE session with the shuffled question IDs so answers get persisted
    const questionIds = this.rows().map(r => r.id);
    if (questionIds.length > 0) {
      const categoryIdForStart = this.categoryId === 'all' ? null : this.categoryId;
      this.examService.start({
        categoryId: categoryIdForStart,
        mode: 'QUICKFIRE',
        questionIds,
      }).subscribe({
        next: s => this.sessionId.set(s.sessionId),
        error: () => { /* non-fatal — QuickFire still works client-side */ }
      });
    }
    if (preset > 0) {
      this.timeLeft.set(preset);
      this.timerHandle = setInterval(() => {
        const t = this.timeLeft() - 1;
        this.timeLeft.set(t);
        if (t <= 0) this.revealAll();
      }, 1000);
    }
    // Focus the first input
    queueMicrotask(() => {
      const el = document.querySelector<HTMLInputElement>('.quickfire-row input');
      el?.focus();
    });
  }

  private stopTimer(): void {
    if (this.timerHandle) { clearInterval(this.timerHandle); this.timerHandle = null; }
  }

  /** Called on every keystroke in a row's input — check for a match. */
  onInput(row: Row, value: string): void {
    row.input = value;
    if (row.status !== 'pending' || !this.started() || this.finished()) return;
    const typed = normalize(value);
    if (!typed) return;
    const candidates = [row.correctAnswerText, ...(row.acceptedAnswers ?? [])]
      .filter((s): s is string => !!s);
    for (const c of candidates) {
      if (normalize(c) === typed) {
        row.status = 'correct';
        row.matchedWith = c;
        row.input = c;  // normalize display to the canonical answer
        this.rows.update(list => [...list]);  // trigger change detection
        this.flashRow(row.id);
        // Persist the correct answer to the session
        this.recordAnswer(row.id, c);
        // Auto-advance focus to next pending row
        queueMicrotask(() => this.focusNextPending(row.id));
        if (this.pendingCount() === 0) this.finishByCompletion();
        return;
      }
    }
  }

  private flashRow(rowId: number): void {
    queueMicrotask(() => {
      const el = document.querySelector<HTMLElement>(`[data-row-id="${rowId}"]`);
      el?.classList.add('just-matched');
      setTimeout(() => el?.classList.remove('just-matched'), 800);
    });
  }

  private focusNextPending(afterRowId: number): void {
    const list = this.rows();
    const idx = list.findIndex(r => r.id === afterRowId);
    for (let i = idx + 1; i < list.length; i++) {
      if (list[i].status === 'pending') {
        document.querySelector<HTMLInputElement>(`[data-row-id="${list[i].id}"] input`)?.focus();
        return;
      }
    }
    // Wrap around
    for (let i = 0; i < idx; i++) {
      if (list[i].status === 'pending') {
        document.querySelector<HTMLInputElement>(`[data-row-id="${list[i].id}"] input`)?.focus();
        return;
      }
    }
  }

  private finishByCompletion(): void {
    this.stopTimer();
    this.finished.set(true);
    this.toasts.success('🏁 Perfect run!');
    const sid = this.sessionId();
    if (sid) this.examService.complete(sid).subscribe({ error: () => {} });
  }

  /** User gives up on remaining — reveal all unanswered. */
  revealAll(): void {
    this.stopTimer();
    // Record each still-pending row as an empty (wrong) attempt so stats update
    for (const r of this.rows()) {
      if (r.status === 'pending') this.recordAnswer(r.id, '');
    }
    this.rows.update(list => list.map(r => r.status === 'pending' ? ({ ...r, status: 'revealed' as Status }) : r));
    this.finished.set(true);
    const sid = this.sessionId();
    if (sid) this.examService.complete(sid).subscribe({ error: () => {} });
  }

  /** Submit an answer to the backend so it flows into mistake-stats / SRS / daily goal. */
  private recordAnswer(questionId: number, text: string): void {
    const sid = this.sessionId();
    if (!sid) return;  // offline — rely on client-side only
    this.examService.submitAnswer({
      sessionId: sid,
      questionId,
      textAnswer: text,
    }).subscribe({ error: () => {} });
  }

  restart(): void {
    // Reset the recording session on restart
    this.sessionId.set(null);
    this.stopTimer();
    this.started.set(false);
    this.finished.set(false);
    this.timeLeft.set(0);
    this.rows.update(list => {
      const copy = list.map(r => ({ ...r, input: '', status: 'pending' as Status, matchedWith: null }));
      copy.sort(() => Math.random() - 0.5);
      return copy;
    });
  }

  /** Reset with only the missed/revealed questions for a focused retry. */
  retryMissedOnly(): void {
    const missedIds = new Set(this.missedRows().map(r => r.id));
    if (missedIds.size === 0) return;
    this.sessionId.set(null);
    this.stopTimer();
    this.started.set(false);
    this.finished.set(false);
    this.timeLeft.set(0);
    this.rows.update(list => {
      const copy = list
        .filter(r => missedIds.has(r.id))
        .map(r => ({ ...r, input: '', status: 'pending' as Status, matchedWith: null }));
      copy.sort(() => Math.random() - 0.5);
      return copy;
    });
  }

  timerDisplay(): string {
    const t = this.timeLeft();
    const m = Math.floor(t / 60); const s = t % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  md(text: string | null | undefined): string {
    return this.markdown.render(text);
  }

}