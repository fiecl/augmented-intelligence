import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CategoryService } from '../../services/category.service';
import { MarkdownService } from '../../services/markdown.service';
import { PdfExportService } from '../../services/pdf-export.service';
import { QuestionService } from '../../services/question.service';
import { ToastService } from '../../services/toast.service';
import { AssetUrlPipe } from '../../pipes/asset-url.pipe';
import { ImageCarouselComponent } from '../../components/image-carousel/image-carousel.component';
import { UploadService } from '../../services/upload.service';
import { Category } from '../../models/category.model';
import {
  ChoiceInput,
  ClozeBlankInput,
  CreateQuestionRequest,
  PairInput,
  QuestionDetail,
  UpdateQuestionRequest
} from '../../models/question-detail.model';
import { QuestionType, ScoringMode } from '../../models/exam.model';

type EditorState =
  | { kind: 'closed' }
  | { kind: 'add' }
  | { kind: 'edit'; questionId: number };

@Component({
  selector: 'app-manage',
  standalone: true,
  imports: [CommonModule, NgTemplateOutlet, FormsModule, RouterLink, AssetUrlPipe, ImageCarouselComponent],
  templateUrl: './manage.component.html',
  styleUrl: './manage.component.scss'
})
export class ManageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private _fragInit = (() => { setTimeout(() => this.subscribeToFragment(), 0); return true; })();
  private readonly router = inject(Router);
  private readonly categoryService = inject(CategoryService);
  private readonly markdown = inject(MarkdownService);
  private readonly pdfExport = inject(PdfExportService);
  private readonly toasts = inject(ToastService);
  private readonly uploadService = inject(UploadService);
  private readonly questionService = inject(QuestionService);

  categoryId = 0;
  category = signal<Category | null>(null);
  questions = signal<QuestionDetail[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);

  renaming = signal(false);
  renameValue = '';
  renameTimeLimit: number | null = null;
  renameExamDate: string | null = null;
  renameParentId: number | null = null;
  renameSrsEnabled = false;
  renamePerQuestionSeconds: number | null = null;
  allCategoriesList = signal<Category[]>([]);
  exporting = signal(false);
  pdfBusy = signal<'questions' | 'answers' | 'both' | null>(null);
  duplicating = signal(false);

  editor = signal<EditorState>({ kind: 'closed' });

  formType: QuestionType = 'MULTIPLE_CHOICE';
  formText = '';
  formExplanation = '';
  formImageUrl = ''; // legacy single-image kept for compat; new UI uses formImages
  formImages: string[] = [];
  uploadingImage = signal(false);
  formHint = '';
  formDifficulty: string | null = null;
  formPoints = 1;
  formScoringMode: ScoringMode = 'BINARY';
  formNotes = '';
  formAnswer = '';
  formItems = '';
  formTrueFalse: 'true' | 'false' = 'true';
  formChoices: ChoiceInput[] = [];
  formPairs: PairInput[] = [];
  formError = signal<string | null>(null);
  saving = signal(false);
  previewOpen = signal(false);

  /** Per-blank accepted answers for CLOZE; one entry per '___' in the text. */
  formBlanks: ClozeBlankInput[] = [];

  // --- Search / bulk selection state ---
  searchText = signal<string>('');
  /** 'all' | 'fav' | 'nonfav' */
  favoriteFilter = signal<'all' | 'fav' | 'nonfav'>('all');
  sortMode = signal<'id' | 'recent'>('id');
  mistakeStats = signal<Map<number, { wrong: number; total: number }>>(new Map());
  selectedIds = signal<Set<number>>(new Set());
  bulkBusy = signal(false);

  readonly editorOpen = computed(() => this.editor().kind !== 'closed');
  readonly editorQuestionId = computed(() => {
    const e = this.editor();
    return e.kind === 'edit' ? e.questionId : null;
  });

  /** Lowercased, trimmed search filter applied to the question list. */
  readonly filteredQuestions = computed<QuestionDetail[]>(() => {
    const term = this.searchText().trim().toLowerCase();
    const mode = this.favoriteFilter();
    let list = this.questions();
    if (mode === 'fav') list = list.filter(q => q.favorite);
    else if (mode === 'nonfav') list = list.filter(q => !q.favorite);
    if (this.sortMode() === 'recent') {
      list = [...list].sort((a, b) => {
        const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0;
        const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0;
        return tb - ta;  // descending: newest first
      });
    }
    if (!term) return list;
    return list.filter(q =>
      q.text.toLowerCase().includes(term) ||
      (q.correctAnswerText ?? '').toLowerCase().includes(term) ||
      q.acceptedAnswers.some(a => a.toLowerCase().includes(term)) ||
      q.choices.some(c => c.text.toLowerCase().includes(term)) ||
      q.matchPairs.some(mp =>
        mp.leftText.toLowerCase().includes(term) ||
        mp.rightText.toLowerCase().includes(term))
    );
  });

  readonly selectedCount = computed(() => this.selectedIds().size);
  readonly allVisibleSelected = computed(() => {
    const fq = this.filteredQuestions();
    if (fq.length === 0) return false;
    const sel = this.selectedIds();
    return fq.every(q => sel.has(q.id));
  });

  ngOnInit(): void {
    this.categoryId = Number(this.route.snapshot.paramMap.get('categoryId'));
    if (!this.categoryId) { this.router.navigate(['/categories']); return; }
    this.load();
    this.loadAllCategoriesForParentSelect();
    this.loadMistakeStats();
    this.loadAllCategoriesForParentSelect();
  }

  load(): void {
    this.loading.set(true);
    this.categoryService.get(this.categoryId).subscribe({
      next: cat => {
        this.category.set(cat);
        this.renameValue = cat.name;
        this.renameTimeLimit = cat.timeLimitMinutes;
    this.renameExamDate = cat.examDate;
    this.renameParentId = cat.parentId;
    this.renameSrsEnabled = !!cat.srsEnabled;
    this.renamePerQuestionSeconds = cat.perQuestionSeconds;
    this.renamePerQuestionSeconds = cat.perQuestionSeconds;
    this.renameSrsEnabled = !!cat.srsEnabled;
    this.renameExamDate = cat.examDate;
    this.renameParentId = cat.parentId;
        this.questionService.listByCategory(this.categoryId).subscribe({
          next: qs => { this.questions.set(qs); this.loading.set(false); },
          error: () => { this.error.set('Could not load questions.'); this.loading.set(false); }
        });
      },
      error: () => { this.error.set('Could not load category.'); this.loading.set(false); }
    });
  }

  // === Category ops ===

  startRename(): void {
    const cat = this.category(); if (!cat) return;
    this.renameValue = cat.name;
    this.renameTimeLimit = cat.timeLimitMinutes;
    this.renameExamDate = cat.examDate;
    this.renameParentId = cat.parentId;
    this.renaming.set(true);
  }
  cancelRename(): void { this.renaming.set(false); }

  /** Normalize the timer input: empty / 0 / negative = null (no timer). */
  private sanitizeTimer(v: number | null | undefined): number | null {
    if (v === null || v === undefined) return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return null;
    return Math.round(n);
  }

  exportCategory(): void {
    const cat = this.category(); if (!cat) return;
    this.exporting.set(true);
    this.categoryService.exportJson(cat.id).subscribe({
      next: resp => {
        const blob = resp.body ?? new Blob();
        const filename = this.safeFilename(cat.name);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = filename;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        URL.revokeObjectURL(url);
        this.exporting.set(false);
      },
      error: err => {
        this.exporting.set(false);
        this.error.set(err?.error?.message ?? 'Export failed.');
      }
    });
  }

  private safeFilename(name: string): string {
    const slug = name.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '');
    return (slug || 'category') + '.json';
  }

  saveRename(): void {
    const cat = this.category(); if (!cat || !this.renameValue.trim()) return;
    this.categoryService.update(cat.id, {
      name: this.renameValue.trim(),
      description: cat.description,
      timeLimitMinutes: this.sanitizeTimer(this.renameTimeLimit),
      examDate: this.renameExamDate || null,
      parentId: this.renameParentId,
      srsEnabled: this.renameSrsEnabled,
      perQuestionSeconds: this.renamePerQuestionSeconds || null
    }).subscribe({
      next: updated => { this.category.set(updated); this.renaming.set(false); },
      error: err => this.error.set(err?.error?.message ?? 'Rename failed.')
    });
  }
  deleteCategory(): void {
    const cat = this.category(); if (!cat) return;
    if (!confirm(`Delete "${cat.name}" and all ${cat.questionCount} of its questions? Cannot be undone.`)) return;
    this.categoryService.delete(cat.id).subscribe({
      next: () => this.router.navigate(['/categories']),
      error: err => this.error.set(err?.error?.message ?? 'Delete failed.')
    });
  }

  // === Question ops ===

  openAdd(): void {
    this.formType = 'MULTIPLE_CHOICE';
    this.resetForm();
    this.editor.set({ kind: 'add' });
  }

  openEdit(q: QuestionDetail): void {
    this.formNotes = q.notes ?? '';
    this.formType = q.type;
    this.formText = q.text;
    this.formExplanation = q.explanation ?? '';
    this.formImageUrl = q.imageUrl ?? '';
    this.formImages = (q as any).images && (q as any).images.length > 0 ? [...(q as any).images] : (q.imageUrl ? [q.imageUrl] : []);
    this.formHint = q.hint ?? '';
    this.formDifficulty = (q as any).difficulty ?? null;
    this.formPoints = Number(q.points ?? 1);
    this.formScoringMode = q.scoringMode ?? this.defaultScoringModeFor(q.type);
    this.formAnswer = q.type === 'IDENTIFICATION'
      ? (q.acceptedAnswers?.length ? q.acceptedAnswers.join('\n') : (q.correctAnswerText ?? ''))
      : '';
    this.formItems = q.type === 'ENUMERATION' ? (q.acceptedAnswers ?? []).join('\n') :
                     q.type === 'ORDERING'    ? (q.orderingItems  ?? []).join('\n') : '';
    this.formBlanks = q.type === 'CLOZE'
      ? (q.clozeBlanks ?? []).map(b => ({ accepted: b.acceptedAnswers.slice() }))
      : [];
    this.formTrueFalse = (q.correctAnswerText === 'false' ? 'false' : 'true');
    this.formChoices = (q.type === 'MULTIPLE_CHOICE' || q.type === 'MULTI_SELECT') && q.choices.length > 0
      ? q.choices.map(c => ({ text: c.text, correct: c.correct, imageUrl: c.imageUrl ?? '' }))
      : this.defaultChoicesFor(q.type);
    this.formPairs = q.type === 'MATCHING' && q.matchPairs && q.matchPairs.length > 0
      ? q.matchPairs.map(p => ({ left: p.leftText, right: p.rightText }))
      : this.defaultPairsFor(q.type);
    this.formError.set(null);
    this.editor.set({ kind: 'edit', questionId: q.id });
    // After Angular renders the inline editor, bring it into view.
    setTimeout(() => {
      const el = document.querySelector('.inline-editor-slot .editor');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 0);
  }

  private resetForm(): void {
    this.formText = '';
    this.formExplanation = '';
    this.formImageUrl = '';
    this.formImages = [];
    this.formHint = '';
    this.formDifficulty = null;
    this.formPoints = 1;
    this.formScoringMode = this.defaultScoringModeFor(this.formType);
    this.formAnswer = '';
    this.formItems = '';
    this.formTrueFalse = 'true';
    this.formChoices = this.defaultChoicesFor(this.formType);
    this.formPairs = this.defaultPairsFor(this.formType);
    this.formBlanks = this.defaultBlanksFor(this.formType, this.formText);
    this.formNotes = '';
    this.formError.set(null);
  }

  defaultBlanksFor(type: QuestionType, text: string): ClozeBlankInput[] {
    if (type !== 'CLOZE') return [];
    const n = this.countBlanks(text);
    return Array.from({ length: Math.max(1, n) }, () => ({ accepted: [''] }));
  }

  /** Count occurrences of 3+ consecutive underscores in the question text. */
  countBlanks(text: string): number {
    const matches = (text || '').match(/_{3,}/g);
    return matches ? matches.length : 0;
  }

  /** Sync the blanks array when the user adds/removes '___' from the text. */
  onClozeTextChange(): void {
    if (this.formType !== 'CLOZE') return;
    const want = Math.max(1, this.countBlanks(this.formText));
    while (this.formBlanks.length < want) this.formBlanks.push({ accepted: [''] });
    while (this.formBlanks.length > want) this.formBlanks.pop();
  }

  blankAcceptedText(i: number): string {
    return this.formBlanks[i]?.accepted.join('\n') ?? '';
  }
  setBlankAccepted(i: number, raw: string): void {
    if (!this.formBlanks[i]) return;
    this.formBlanks[i].accepted = raw.split('\n').map(s => s.trim()).filter(s => s.length > 0);
    if (this.formBlanks[i].accepted.length === 0) this.formBlanks[i].accepted = [''];
  }



  togglePreview(): void { this.previewOpen.update(v => !v); }
  previewCloze(): string[] { return (this.formText || '').split(/_{3,}/); }
  previewOrderShuffled(): string[] {
    const items = (this.formItems || '').split('\n').map(s => s.trim()).filter(x => x.length > 0);
    const a = items.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  defaultScoringModeFor(type: QuestionType): ScoringMode {
    return (type === 'ENUMERATION' || type === 'MATCHING' || type === 'CLOZE' || type === 'ORDERING') ? 'PARTIAL' : 'BINARY';
  }

  isMultiAnswerType(): boolean {
    return this.formType === 'ENUMERATION' ||
           this.formType === 'MATCHING' ||
           this.formType === 'MULTI_SELECT' ||
           this.formType === 'CLOZE' ||
           this.formType === 'ORDERING';
  }

  private defaultChoicesFor(type: QuestionType): ChoiceInput[] {
    if (type === 'MULTIPLE_CHOICE' || type === 'MULTI_SELECT') {
      return [
        { text: '', correct: true,  imageUrl: '' },
        { text: '', correct: false, imageUrl: '' }
      ];
    }
    return [];
  }

  private defaultPairsFor(type: QuestionType): PairInput[] {
    if (type === 'MATCHING') {
      return [
        { left: '', right: '' },
        { left: '', right: '' }
      ];
    }
    return [];
  }

  onTypeChange(): void {
    this.formAnswer = '';
    this.formItems = '';
    this.formTrueFalse = 'true';
    this.formChoices = this.defaultChoicesFor(this.formType);
    this.formPairs = this.defaultPairsFor(this.formType);
    this.formScoringMode = this.defaultScoringModeFor(this.formType);
    this.formError.set(null);
  }

  closeEditor(): void { this.editor.set({ kind: 'closed' }); }

  addChoice(): void { this.formChoices.push({ text: '', correct: false, imageUrl: '' }); }
  removeChoice(index: number): void {
    if (this.formChoices.length <= 2) return;
    const removed = this.formChoices[index];
    this.formChoices.splice(index, 1);
    if (this.formType === 'MULTIPLE_CHOICE' && removed.correct && !this.formChoices.some(c => c.correct)) {
      this.formChoices[0].correct = true;
    }
  }
  setCorrectSingle(index: number): void {
    this.formChoices.forEach((c, i) => { c.correct = (i === index); });
  }
  toggleCorrectMulti(index: number): void {
    this.formChoices[index].correct = !this.formChoices[index].correct;
  }

  addPair(): void { this.formPairs.push({ left: '', right: '' }); }
  removePair(index: number): void {
    if (this.formPairs.length <= 2) return;
    this.formPairs.splice(index, 1);
  }

  save(): void {
    if (!this.formText.trim()) { this.formError.set('Question text is required.'); return; }

    const state = this.editor();
    const base: Partial<CreateQuestionRequest & UpdateQuestionRequest> = {
      text: this.formText.trim(),
      explanation: this.formExplanation.trim() || null,
      imageUrl: this.formImageUrl?.trim() || null,
      hint: this.formHint.trim() || null,
      difficulty: this.formDifficulty || null,
      images: this.formImages.map(s => (s || '').trim()).filter(s => s.length > 0),
      points: Number(this.formPoints) || 1,
      scoringMode: this.formScoringMode,
      notes: this.formNotes.trim() || null
    };

    switch (this.formType) {
      case 'IDENTIFICATION': {
        const answers = this.formAnswer.split('\n').map(s => s.trim()).filter(s => s.length > 0);
        if (answers.length === 0) { this.formError.set('Identification needs at least one answer.'); return; }
        base.answer = answers;
        break;
      }
      case 'TRUE_FALSE': {
        base.answer = [this.formTrueFalse];
        break;
      }
      case 'ENUMERATION': {
        const items = this.formItems.split('\n').map(s => s.trim()).filter(s => s.length > 0);
        if (items.length < 2) { this.formError.set('Enumeration needs at least 2 items.'); return; }
        base.items = items;
        break;
      }
      case 'MULTIPLE_CHOICE':
      case 'MULTI_SELECT': {
        const choices = this.formChoices
          .filter(c => c.text.trim() !== '' || (c.imageUrl?.trim() ?? '') !== '')
          .map(c => ({
            text: c.text.trim(),
            correct: c.correct,
            imageUrl: (c.imageUrl?.trim() ?? '') || null
          }));
        if (choices.length < 2) { this.formError.set('Needs at least 2 non-empty choices.'); return; }
        const correctCount = choices.filter(c => c.correct).length;
        if (this.formType === 'MULTIPLE_CHOICE' && correctCount !== 1) {
          this.formError.set('Multiple-choice needs exactly 1 correct choice.'); return;
        }
        if (this.formType === 'MULTI_SELECT' && correctCount < 1) {
          this.formError.set('Multi-select needs at least 1 correct choice.'); return;
        }
        base.choices = choices;
        break;
      }
      case 'MATCHING': {
        const pairs = this.formPairs
          .filter(p => p.left.trim() !== '' && p.right.trim() !== '')
          .map(p => ({ left: p.left.trim(), right: p.right.trim() }));
        if (pairs.length < 2) { this.formError.set('Matching needs at least 2 complete pairs.'); return; }
        base.pairs = pairs;
        break;
      }
      case 'CLOZE': {
        const placeholders = this.countBlanks(this.formText);
        if (placeholders === 0) {
          this.formError.set("Cloze text must contain at least one '___' blank.");
          return;
        }
        if (this.formBlanks.length !== placeholders) {
          this.formError.set(`Text has ${placeholders} blank(s) but you've defined ${this.formBlanks.length} answer set(s).`);
          return;
        }
        for (let i = 0; i < this.formBlanks.length; i++) {
          const list = this.formBlanks[i].accepted.filter(s => s.trim().length > 0);
          if (list.length === 0) {
            this.formError.set(`Blank ${i + 1} needs at least one accepted answer.`);
            return;
          }
          this.formBlanks[i] = { accepted: list };
        }
        base.blanks = this.formBlanks;
        break;
      }
      case 'ORDERING': {
        const items = this.formItems.split('\n').map(s => s.trim()).filter(s => s.length > 0);
        if (items.length < 2) { this.formError.set('Ordering needs at least 2 items.'); return; }
        base.items = items;
        break;
      }
    }

    this.saving.set(true); this.formError.set(null);

    if (state.kind === 'add') {
      const createPayload: CreateQuestionRequest = {
        ...(base as CreateQuestionRequest),
        categoryId: this.categoryId,
        type: this.formType,
        text: base.text!,
      };
      this.questionService.create(createPayload).subscribe({
        next: created => {
          this.saving.set(false);
          this.closeEditor();
          this.loadAndScrollTo(created.id);
        },
        error: err => { this.saving.set(false); this.formError.set(err?.error?.message ?? 'Create failed.'); }
      });
    } else if (state.kind === 'edit') {
      const updatePayload: UpdateQuestionRequest = {
        ...(base as UpdateQuestionRequest),
        text: base.text!,
      };
      this.questionService.update(state.questionId, updatePayload).subscribe({
        next: updated => {
          this.saving.set(false);
          this.closeEditor();
          this.loadAndScrollTo(updated.id);
        },
        error: err => { this.saving.set(false); this.formError.set(err?.error?.message ?? 'Update failed.'); }
      });
    }
  }

  deleteQuestion(q: QuestionDetail): void {
    const snippet = q.text.length > 50 ? q.text.substring(0, 50) + '…' : q.text;
    if (!confirm(`Delete this question?\n\n"${snippet}"`)) return;
    this.questionService.delete(q.id).subscribe({
      next: () => this.load(),
      error: err => this.error.set(err?.error?.message ?? 'Delete failed.')
    });
  }


  setFavoriteFilter(mode: 'all' | 'fav' | 'nonfav'): void { this.favoriteFilter.set(mode); }
  setSortMode(m: 'id' | 'recent'): void { this.sortMode.set(m); }

  loadMistakeStats(): void {
    this.categoryService.mistakeStats(this.categoryId).subscribe({
      next: stats => {
        const m = new Map<number, { wrong: number; total: number }>();
        for (const s of stats) {
          m.set(s.questionId, { wrong: s.timesWrong, total: s.timesAnswered });
        }
        this.mistakeStats.set(m);
      },
      error: () => {}
    });
  }

  /** Returns 0-1 wrong-rate for a question, or null if never answered. */
  wrongRate(questionId: number): number | null {
    const s = this.mistakeStats().get(questionId);
    if (!s || s.total === 0) return null;
    return s.wrong / s.total;
  }

  /** Label for the mistake badge, e.g. "3/5 wrong" or null. */
  mistakeLabel(questionId: number): string | null {
    const s = this.mistakeStats().get(questionId);
    if (!s || s.total === 0) return null;
    return `${s.wrong}/${s.total} missed`;
  }

  mistakeSeverity(questionId: number): 'hot' | 'warm' | 'cool' | null {
    const r = this.wrongRate(questionId);
    if (r === null) return null;
    if (r >= 0.6) return 'hot';
    if (r >= 0.3) return 'warm';
    return 'cool';
  }

  // === Favorite toggle (single) ===
  toggleFavorite(q: QuestionDetail): void {
    this.questionService.setFavorite(q.id, !q.favorite).subscribe({
      next: updated => {
        this.questions.update(list => list.map(x => x.id === q.id ? updated : x));
      },
      error: err => this.error.set(err?.error?.message ?? 'Could not update favorite.')
    });
  }

  // === Selection ===
  isSelected(id: number): boolean { return this.selectedIds().has(id); }
  toggleSelected(id: number): void {
    const next = new Set(this.selectedIds());
    if (next.has(id)) next.delete(id); else next.add(id);
    this.selectedIds.set(next);
  }
  selectAllVisible(select: boolean): void {
    const next = new Set(this.selectedIds());
    for (const q of this.filteredQuestions()) {
      if (select) next.add(q.id); else next.delete(q.id);
    }
    this.selectedIds.set(next);
  }
  clearSelection(): void { this.selectedIds.set(new Set()); }

  // === Bulk ops ===
  bulkDelete(): void {
    const ids = Array.from(this.selectedIds());
    if (ids.length === 0) return;
    if (!confirm(`Delete ${ids.length} question(s)? Cannot be undone.`)) return;
    this.bulkBusy.set(true);
    this.questionService.batchDelete(ids).subscribe({
      next: res => {
        this.bulkBusy.set(false);
        if (res.failedIds.length > 0) {
          this.error.set(`Deleted ${res.deleted}. ${res.failedIds.length} couldn't be removed (referenced in past exams).`);
        }
        this.clearSelection();
        this.load();
      },
      error: err => {
        this.bulkBusy.set(false);
        this.error.set(err?.error?.message ?? 'Bulk delete failed.');
      }
    });
  }

  bulkSetFavorite(fav: boolean): void {
    const ids = Array.from(this.selectedIds());
    if (ids.length === 0) return;
    this.bulkBusy.set(true);
    this.questionService.batchUpdate(ids, { favorite: fav }).subscribe({
      next: () => { this.bulkBusy.set(false); this.clearSelection(); this.load(); },
      error: err => {
        this.bulkBusy.set(false);
        this.error.set(err?.error?.message ?? 'Bulk update failed.');
      }
    });
  }

  bulkSetPoints(): void {
    const ids = Array.from(this.selectedIds());
    if (ids.length === 0) return;
    const raw = prompt(`Set points for ${ids.length} question(s). Current values will be overwritten.`);
    if (raw == null) return;
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) { this.error.set('Points must be a positive number.'); return; }
    this.bulkBusy.set(true);
    this.questionService.batchUpdate(ids, { points: n }).subscribe({
      next: () => { this.bulkBusy.set(false); this.clearSelection(); this.load(); },
      error: err => {
        this.bulkBusy.set(false);
        this.error.set(err?.error?.message ?? 'Bulk update failed.');
      }
    });
  }

  bulkSetScoringMode(mode: ScoringMode): void {
    const ids = Array.from(this.selectedIds());
    if (ids.length === 0) return;
    this.bulkBusy.set(true);
    this.questionService.batchUpdate(ids, { scoringMode: mode }).subscribe({
      next: () => { this.bulkBusy.set(false); this.clearSelection(); this.load(); },
      error: err => {
        this.bulkBusy.set(false);
        this.error.set(err?.error?.message ?? 'Bulk update failed.');
      }
    });
  }

  bulkSetDifficulty(difficulty: 'EASY' | 'MEDIUM' | 'HARD' | 'NONE'): void {
    const ids = Array.from(this.selectedIds());
    if (ids.length === 0) return;
    this.bulkBusy.set(true);
    this.questionService.batchUpdate(ids, { difficulty }).subscribe({
      next: () => { this.bulkBusy.set(false); this.clearSelection(); this.load(); },
      error: err => {
        this.bulkBusy.set(false);
        this.error.set(err?.error?.message ?? 'Bulk difficulty update failed.');
      }
    });
  }

  bulkMoveToCategory(targetCategoryId: number): void {
    const ids = Array.from(this.selectedIds());
    if (ids.length === 0) return;
    if (!Number.isFinite(targetCategoryId) || targetCategoryId === this.categoryId) return;
    const name = this.allCategoriesForParent().find(c => c.id === targetCategoryId)?.name ?? 'that category';
    if (!confirm(`Move ${ids.length} question(s) to "${name}"?`)) return;
    this.bulkBusy.set(true);
    this.questionService.batchUpdate(ids, { categoryId: targetCategoryId }).subscribe({
      next: () => { this.bulkBusy.set(false); this.clearSelection(); this.load(); },
      error: err => {
        this.bulkBusy.set(false);
        this.error.set(err?.error?.message ?? 'Move failed.');
      }
    });
  }



  // === PDF export ===
  async exportBothPdfs(): Promise<void> {
    const cat = this.category();
    if (!cat || this.questions().length === 0) return;
    this.pdfBusy.set('both');
    try {
      await this.pdfExport.downloadBoth(cat, this.questions());
    } catch (e: any) {
      this.toasts.error(e?.message ?? 'Could not export PDFs');
    } finally {
      this.pdfBusy.set(null);
    }
  }

  async exportPdf(mode: 'questions-only' | 'answers'): Promise<void> {
    const cat = this.category(); if (!cat) return;
    this.pdfBusy.set(mode === 'answers' ? 'answers' : 'questions');
    try {
      await this.pdfExport.download(cat, this.questions(), { mode });
    } catch (e: any) {
      this.error.set(e?.message ?? 'PDF export failed.');
    } finally {
      this.pdfBusy.set(null);
    }
  }


  duplicateCategory(): void {
    const cat = this.category(); if (!cat) return;
    if (!confirm(`Create a copy of "${cat.name}" with all ${cat.questionCount} questions?`)) return;
    this.duplicating.set(true);
    this.categoryService.duplicate(cat.id).subscribe({
      next: newCat => {
        this.duplicating.set(false);
        this.router.navigate(['/manage', newCat.id]);
      },
      error: err => {
        this.duplicating.set(false);
        this.error.set(err?.error?.message ?? 'Duplicate failed.');
      }
    });
  }

  allCategoriesForParent(): Category[] {
    const me = this.category();
    return this.allCategoriesList().filter(c => !me || c.id !== me.id);
  }

  loadAllCategoriesForParentSelect(): void {
    this.categoryService.list().subscribe({
      next: list => this.allCategoriesList.set(list),
      error: () => {}
    });
  }

  // === Image upload / list helpers ===

  onImageFilesPicked(evt: Event): void {
    const files = (evt.target as HTMLInputElement).files;
    if (!files || files.length === 0) return;
    this.uploadingImage.set(true);
    // Upload sequentially and append URLs to formImages
    const uploadNext = (idx: number): void => {
      if (idx >= files.length) {
        this.uploadingImage.set(false);
        (evt.target as HTMLInputElement).value = '';
        return;
      }
      this.uploadService.uploadImage(files[idx]).subscribe({
        next: res => {
          this.formImages = [...this.formImages, res.url];
          uploadNext(idx + 1);
        },
        error: err => {
          this.toasts.error(err?.error?.message ?? 'Upload failed');
          this.uploadingImage.set(false);
        }
      });
    };
    uploadNext(0);
  }

  addEmptyImageUrl(): void {
    this.formImages = [...this.formImages, ''];
  }

  updateImage(index: number, value: string): void {
    const copy = [...this.formImages];
    copy[index] = value;
    this.formImages = copy;
  }

  removeImage(index: number): void {
    this.formImages = this.formImages.filter((_, i) => i !== index);
  }

  moveImageUp(index: number): void {
    if (index <= 0) return;
    const copy = [...this.formImages];
    [copy[index - 1], copy[index]] = [copy[index], copy[index - 1]];
    this.formImages = copy;
  }

  moveImageDown(index: number): void {
    if (index >= this.formImages.length - 1) return;
    const copy = [...this.formImages];
    [copy[index + 1], copy[index]] = [copy[index], copy[index + 1]];
    this.formImages = copy;
  }

  /** Reload the question list, then scroll the given question row into view. */
  private subscribeToFragment(): void {
    this.route.fragment.subscribe(fragment => {
      if (!fragment || !fragment.startsWith('q-')) return;
      const qid = Number(fragment.slice(2));
      if (isNaN(qid)) return;
      this.scrollToQuestionWhenReady(qid);
    });
  }

  private scrollToQuestionWhenReady(questionId: number, attempt = 0): void {
    // Give up after ~5s total (25 * 200ms)
    if (attempt >= 25) return;
    const el = document.getElementById('q-' + questionId);
    if (el && !this.loading()) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('just-saved');
      setTimeout(() => el.classList.remove('just-saved'), 1800);
      return;
    }
    setTimeout(() => this.scrollToQuestionWhenReady(questionId, attempt + 1), 200);
  }

  loadAndScrollTo(questionId: number): void {
    this.loading.set(true);
    this.questionService.listByCategory(this.categoryId).subscribe({
      next: list => {
        this.questions.set(list);
        this.loading.set(false);
        // Wait a tick for *ngFor to render the rows, then scroll
        setTimeout(() => {
          const el = document.getElementById('q-' + questionId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            // Brief highlight so the user knows which one just saved
            el.classList.add('just-saved');
            setTimeout(() => el.classList.remove('just-saved'), 1800);
          }
        }, 80);
      },
      error: () => { this.loading.set(false); }
    });
  }


  /** Clipboard-paste handler on the Question-text textarea — uploads any pasted image to formImages. */
  onEditorPaste(e: ClipboardEvent): void {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        e.preventDefault();  // don't paste the garbage filename into the textarea
        const blob = item.getAsFile();
        if (!blob) return;
        const named = new File([blob], `pasted-${Date.now()}.png`, { type: blob.type });
        this.uploadingImage.set(true);
        this.uploadService.uploadImage(named).subscribe({
          next: res => {
            this.formImages = [...this.formImages, res.url];
            this.uploadingImage.set(false);
            this.toasts.success('Image pasted');
          },
          error: err => {
            this.uploadingImage.set(false);
            this.toasts.error(err?.error?.message ?? 'Paste upload failed');
          }
        });
        return;
      }
    }
  }



  /**
   * Near-duplicate detection via Jaccard similarity on word sets (≥70% overlap).
   * Recomputed on demand from this.questions(). Returns a Map<questionId, partnerId>.
   */
  private _dupCache: { questions: unknown; map: Map<number, number> } = { questions: null, map: new Map() };
  duplicatePairs(): Map<number, number> {
    const qs = this.questions();
    if (this._dupCache.questions === qs) return this._dupCache.map;
    const map = new Map<number, number>();
    if (qs.length >= 2) {
      const tokenize = (s: string): Set<string> => {
        const words = (s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length >= 3);
        return new Set(words);
      };
      const tokens = qs.map(q => ({ id: q.id, set: tokenize(q.text) }));
      const jaccard = (a: Set<string>, b: Set<string>): number => {
        if (a.size === 0 || b.size === 0) return 0;
        let intersect = 0;
        a.forEach(x => { if (b.has(x)) intersect++; });
        return intersect / (a.size + b.size - intersect);
      };
      for (let i = 0; i < tokens.length; i++) {
        for (let j = i + 1; j < tokens.length; j++) {
          if (tokens[i].set.size < 3 || tokens[j].set.size < 3) continue;
          if (jaccard(tokens[i].set, tokens[j].set) >= 0.70) {
            if (!map.has(tokens[i].id)) map.set(tokens[i].id, tokens[j].id);
            if (!map.has(tokens[j].id)) map.set(tokens[j].id, tokens[i].id);
          }
        }
      }
    }
    this._dupCache = { questions: qs, map };
    return map;
  }

  duplicateOf(questionId: number): number | null {
    return this.duplicatePairs().get(questionId) ?? null;
  }


  md(text: string | null | undefined): string {
    return this.markdown.render(text);
  }

}