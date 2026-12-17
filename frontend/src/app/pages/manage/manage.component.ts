import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CategoryService } from '../../services/category.service';
import { QuestionService } from '../../services/question.service';
import { Category } from '../../models/category.model';
import {
  ChoiceInput,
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
  imports: [CommonModule, NgTemplateOutlet, FormsModule, RouterLink],
  templateUrl: './manage.component.html',
  styleUrl: './manage.component.scss'
})
export class ManageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly categoryService = inject(CategoryService);
  private readonly questionService = inject(QuestionService);

  categoryId = 0;
  category = signal<Category | null>(null);
  questions = signal<QuestionDetail[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);

  renaming = signal(false);
  renameValue = '';
  renameTimeLimit: number | null = null;
  exporting = signal(false);

  editor = signal<EditorState>({ kind: 'closed' });

  formType: QuestionType = 'MULTIPLE_CHOICE';
  formText = '';
  formExplanation = '';
  formImageUrl = '';
  formHint = '';
  formPoints = 1;
  formScoringMode: ScoringMode = 'BINARY';
  formAnswer = '';
  formItems = '';
  formTrueFalse: 'true' | 'false' = 'true';
  formChoices: ChoiceInput[] = [];
  formPairs: PairInput[] = [];
  formError = signal<string | null>(null);
  saving = signal(false);

  readonly editorOpen = computed(() => this.editor().kind !== 'closed');
  readonly editorQuestionId = computed(() => {
    const e = this.editor();
    return e.kind === 'edit' ? e.questionId : null;
  });

  ngOnInit(): void {
    this.categoryId = Number(this.route.snapshot.paramMap.get('categoryId'));
    if (!this.categoryId) { this.router.navigate(['/categories']); return; }
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.categoryService.get(this.categoryId).subscribe({
      next: cat => {
        this.category.set(cat);
        this.renameValue = cat.name;
        this.renameTimeLimit = cat.timeLimitMinutes;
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
    this.categoryService.update(cat.id, { name: this.renameValue.trim(), description: cat.description, timeLimitMinutes: this.sanitizeTimer(this.renameTimeLimit) }).subscribe({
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
    this.formType = q.type;
    this.formText = q.text;
    this.formExplanation = q.explanation ?? '';
    this.formImageUrl = q.imageUrl ?? '';
    this.formHint = q.hint ?? '';
    this.formPoints = Number(q.points ?? 1);
    this.formScoringMode = q.scoringMode ?? this.defaultScoringModeFor(q.type);
    this.formAnswer = q.type === 'IDENTIFICATION'
      ? (q.acceptedAnswers?.length ? q.acceptedAnswers.join('\n') : (q.correctAnswerText ?? ''))
      : '';
    this.formItems = q.type === 'ENUMERATION' ? (q.acceptedAnswers ?? []).join('\n') : '';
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
    this.formHint = '';
    this.formPoints = 1;
    this.formScoringMode = this.defaultScoringModeFor(this.formType);
    this.formAnswer = '';
    this.formItems = '';
    this.formTrueFalse = 'true';
    this.formChoices = this.defaultChoicesFor(this.formType);
    this.formPairs = this.defaultPairsFor(this.formType);
    this.formError.set(null);
  }

  defaultScoringModeFor(type: QuestionType): ScoringMode {
    return (type === 'ENUMERATION' || type === 'MATCHING') ? 'PARTIAL' : 'BINARY';
  }

  isMultiAnswerType(): boolean {
    return this.formType === 'ENUMERATION' ||
           this.formType === 'MATCHING' ||
           this.formType === 'MULTI_SELECT';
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
      imageUrl: this.formImageUrl.trim() || null,
      hint: this.formHint.trim() || null,
      points: Number(this.formPoints) || 1,
      scoringMode: this.formScoringMode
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
    }

    this.saving.set(true); this.formError.set(null);

    if (state.kind === 'add') {
      const createPayload: CreateQuestionRequest = {
        categoryId: this.categoryId,
        type: this.formType,
        text: base.text!,
        explanation: base.explanation,
        imageUrl: base.imageUrl,
        hint: base.hint,
        points: base.points,
        scoringMode: base.scoringMode,
        answer: base.answer,
        items: base.items,
        choices: base.choices,
        pairs: base.pairs
      };
      this.questionService.create(createPayload).subscribe({
        next: () => { this.saving.set(false); this.closeEditor(); this.load(); },
        error: err => { this.saving.set(false); this.formError.set(err?.error?.message ?? 'Create failed.'); }
      });
    } else if (state.kind === 'edit') {
      const updatePayload: UpdateQuestionRequest = {
        text: base.text!,
        explanation: base.explanation,
        imageUrl: base.imageUrl,
        hint: base.hint,
        points: base.points,
        scoringMode: base.scoringMode,
        answer: base.answer,
        items: base.items,
        choices: base.choices,
        pairs: base.pairs
      };
      this.questionService.update(state.questionId, updatePayload).subscribe({
        next: () => { this.saving.set(false); this.closeEditor(); this.load(); },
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
}
