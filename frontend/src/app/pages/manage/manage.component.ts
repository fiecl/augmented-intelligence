import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CategoryService } from '../../services/category.service';
import { QuestionService } from '../../services/question.service';
import { Category } from '../../models/category.model';
import {
  ChoiceInput,
  CreateQuestionRequest,
  QuestionDetail,
  UpdateQuestionRequest
} from '../../models/question-detail.model';
import { QuestionType } from '../../models/exam.model';

type EditorState =
  | { kind: 'closed' }
  | { kind: 'add' }
  | { kind: 'edit'; questionId: number };

@Component({
  selector: 'app-manage',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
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

  // Category rename
  renaming = signal(false);
  renameValue = '';

  // Question editor state
  editor = signal<EditorState>({ kind: 'closed' });
  formType: QuestionType = 'MULTIPLE_CHOICE';
  formText = '';
  formExplanation = '';
  formAnswer = '';
  formChoices: ChoiceInput[] = [];
  formError = signal<string | null>(null);
  saving = signal(false);

  readonly editorOpen = computed(() => this.editor().kind !== 'closed');

  ngOnInit(): void {
    this.categoryId = Number(this.route.snapshot.paramMap.get('categoryId'));
    if (!this.categoryId) {
      this.router.navigate(['/categories']);
      return;
    }
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.categoryService.get(this.categoryId).subscribe({
      next: cat => {
        this.category.set(cat);
        this.renameValue = cat.name;
        this.questionService.listByCategory(this.categoryId).subscribe({
          next: qs => {
            this.questions.set(qs);
            this.loading.set(false);
          },
          error: () => {
            this.error.set('Could not load questions.');
            this.loading.set(false);
          }
        });
      },
      error: () => {
        this.error.set('Could not load category.');
        this.loading.set(false);
      }
    });
  }

  // ============ Category actions ============

  startRename(): void {
    const cat = this.category();
    if (!cat) return;
    this.renameValue = cat.name;
    this.renaming.set(true);
  }

  cancelRename(): void {
    this.renaming.set(false);
  }

  saveRename(): void {
    const cat = this.category();
    if (!cat || !this.renameValue.trim()) return;
    this.categoryService.update(cat.id, {
      name: this.renameValue.trim(),
      description: cat.description
    }).subscribe({
      next: updated => {
        this.category.set(updated);
        this.renaming.set(false);
      },
      error: err => this.error.set(err?.error?.message ?? 'Rename failed.')
    });
  }

  deleteCategory(): void {
    const cat = this.category();
    if (!cat) return;
    if (!confirm(`Delete category "${cat.name}" and all ${cat.questionCount} of its questions? This cannot be undone.`)) {
      return;
    }
    this.categoryService.delete(cat.id).subscribe({
      next: () => this.router.navigate(['/categories']),
      error: err => this.error.set(err?.error?.message ?? 'Delete failed.')
    });
  }

  // ============ Question actions ============

  openAdd(): void {
    this.formType = 'MULTIPLE_CHOICE';
    this.formText = '';
    this.formExplanation = '';
    this.formAnswer = '';
    this.formChoices = [
      { text: '', correct: true },
      { text: '', correct: false }
    ];
    this.formError.set(null);
    this.editor.set({ kind: 'add' });
  }

  openEdit(q: QuestionDetail): void {
    this.formType = q.type;
    this.formText = q.text;
    this.formExplanation = q.explanation ?? '';
    this.formAnswer = q.correctAnswerText ?? '';
    this.formChoices = q.choices.length > 0
      ? q.choices.map(c => ({ text: c.text, correct: c.correct }))
      : [
          { text: '', correct: true },
          { text: '', correct: false }
        ];
    this.formError.set(null);
    this.editor.set({ kind: 'edit', questionId: q.id });
  }

  closeEditor(): void {
    this.editor.set({ kind: 'closed' });
  }

  addChoice(): void {
    this.formChoices = [...this.formChoices, { text: '', correct: false }];
  }

  removeChoice(index: number): void {
    if (this.formChoices.length <= 2) return;
    const removed = this.formChoices[index];
    this.formChoices = this.formChoices.filter((_, i) => i !== index);
    // If we removed the correct one, mark the first as correct
    if (removed.correct && !this.formChoices.some(c => c.correct)) {
      this.formChoices[0].correct = true;
    }
  }

  setCorrect(index: number): void {
    this.formChoices = this.formChoices.map((c, i) => ({ ...c, correct: i === index }));
  }

  save(): void {
    if (!this.formText.trim()) {
      this.formError.set('Question text is required.');
      return;
    }

    const state = this.editor();
    const payload: Partial<CreateQuestionRequest & UpdateQuestionRequest> = {
      text: this.formText.trim(),
      explanation: this.formExplanation.trim() || null
    };

    if (this.formType === 'IDENTIFICATION') {
      if (!this.formAnswer.trim()) {
        this.formError.set('Identification questions need an answer.');
        return;
      }
      payload.answer = this.formAnswer.trim();
    } else {
      const choices = this.formChoices.filter(c => c.text.trim() !== '');
      if (choices.length < 2) {
        this.formError.set('Multiple-choice needs at least 2 non-empty choices.');
        return;
      }
      if (choices.filter(c => c.correct).length !== 1) {
        this.formError.set('Exactly 1 choice must be marked correct.');
        return;
      }
      payload.choices = choices.map(c => ({ text: c.text.trim(), correct: c.correct }));
    }

    this.saving.set(true);
    this.formError.set(null);

    if (state.kind === 'add') {
      const createPayload: CreateQuestionRequest = {
        categoryId: this.categoryId,
        type: this.formType,
        text: payload.text!,
        explanation: payload.explanation,
        answer: payload.answer,
        choices: payload.choices
      };
      this.questionService.create(createPayload).subscribe({
        next: () => {
          this.saving.set(false);
          this.closeEditor();
          this.load();
        },
        error: err => {
          this.saving.set(false);
          this.formError.set(err?.error?.message ?? 'Create failed.');
        }
      });
    } else if (state.kind === 'edit') {
      const updatePayload: UpdateQuestionRequest = {
        text: payload.text!,
        explanation: payload.explanation,
        answer: payload.answer,
        choices: payload.choices
      };
      this.questionService.update(state.questionId, updatePayload).subscribe({
        next: () => {
          this.saving.set(false);
          this.closeEditor();
          this.load();
        },
        error: err => {
          this.saving.set(false);
          this.formError.set(err?.error?.message ?? 'Update failed.');
        }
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
