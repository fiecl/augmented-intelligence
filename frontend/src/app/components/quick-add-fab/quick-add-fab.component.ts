import { Component, HostListener, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CategoryService } from '../../services/category.service';
import { QuestionService } from '../../services/question.service';
import { UploadService } from '../../services/upload.service';
import { ToastService } from '../../services/toast.service';
import { Category } from '../../models/category.model';
import { CreateQuestionRequest } from '../../models/question-detail.model';

type FabType = 'MULTIPLE_CHOICE' | 'IDENTIFICATION' | 'TRUE_FALSE';

@Component({
  selector: 'app-quick-add-fab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './quick-add-fab.component.html',
  styleUrl: './quick-add-fab.component.scss'
})
export class QuickAddFabComponent implements OnInit {
  private readonly categoryService = inject(CategoryService);
  private readonly questionService = inject(QuestionService);
  private readonly uploadService = inject(UploadService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  open = signal(false);
  saving = signal(false);
  categories = signal<Category[]>([]);

  // Form state
  selectedCategoryId = signal<number | null>(null);
  type = signal<FabType>('MULTIPLE_CHOICE');
  questionText = signal('');
  explanation = signal('');
  difficulty = signal<string>('');
  imageUrl = signal<string | null>(null);
  uploading = signal(false);

  // MC state — 4 choices with one marked correct
  mcChoices = signal<{ text: string; correct: boolean }[]>([
    { text: '', correct: true },
    { text: '', correct: false },
    { text: '', correct: false },
    { text: '', correct: false }
  ]);

  // IDENTIFICATION state
  identAnswer = signal('');

  // TRUE_FALSE state
  tfAnswer = signal<'TRUE' | 'FALSE'>('TRUE');

  canSubmit = computed(() => {
    if (this.selectedCategoryId() == null) return false;
    if (!this.questionText().trim()) return false;
    switch (this.type()) {
      case 'MULTIPLE_CHOICE':
        return this.mcChoices().every(c => c.text.trim().length > 0)
            && this.mcChoices().some(c => c.correct);
      case 'IDENTIFICATION':
        return this.identAnswer().trim().length > 0;
      case 'TRUE_FALSE':
        return true;
    }
  });

  ngOnInit(): void {
    this.categoryService.list().subscribe({
      next: cats => this.categories.set(cats),
      error: () => {}
    });
  }

  @HostListener('window:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement;
    const inInput = target.matches('input, textarea, [contenteditable]');
    // Ctrl+Shift+N (or Cmd+Shift+N) opens the quick-add
    if (!inInput && (e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      this.openDrawer();
    } else if (e.key === 'Escape' && this.open()) {
      this.close();
    }
  }

  openDrawer(): void {
    this.open.set(true);
    this.resetForm();
    // Preselect first category if user is on a /manage/:id route
    const m = this.router.url.match(/\/manage\/(\d+)/);
    if (m) this.selectedCategoryId.set(Number(m[1]));
  }

  close(): void {
    this.open.set(false);
  }

  resetForm(): void {
    this.questionText.set('');
    this.explanation.set('');
    this.difficulty.set('');
    this.imageUrl.set(null);
    this.type.set('MULTIPLE_CHOICE');
    this.mcChoices.set([
      { text: '', correct: true },
      { text: '', correct: false },
      { text: '', correct: false },
      { text: '', correct: false }
    ]);
    this.identAnswer.set('');
    this.tfAnswer.set('TRUE');
  }

  setChoiceCorrect(idx: number): void {
    this.mcChoices.set(this.mcChoices().map((c, i) => ({ ...c, correct: i === idx })));
  }
  setChoiceText(idx: number, text: string): void {
    this.mcChoices.set(this.mcChoices().map((c, i) => i === idx ? { ...c, text } : c));
  }

  // Handle paste event on the question text field — image clipboard support
  onPaste(e: ClipboardEvent): void {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const blob = item.getAsFile();
        if (blob) this.uploadPastedImage(blob);
        return;
      }
    }
  }

  private uploadPastedImage(blob: File): void {
    this.uploading.set(true);
    // Rename to something sensible
    const named = new File([blob], `pasted-${Date.now()}.png`, { type: blob.type });
    this.uploadService.uploadImage(named).subscribe({
      next: r => {
        this.imageUrl.set(r.url);
        this.uploading.set(false);
        this.toasts.success('Image pasted');
      },
      error: () => {
        this.uploading.set(false);
        this.toasts.error('Could not upload pasted image');
      }
    });
  }

  removeImage(): void { this.imageUrl.set(null); }

  save(createAnother: boolean): void {
    if (!this.canSubmit() || this.saving()) return;
    this.saving.set(true);

    const base: CreateQuestionRequest = {
      categoryId: this.selectedCategoryId()!,
      type: this.type() as any,
      text: this.questionText().trim(),
      explanation: this.explanation().trim() || null,
      imageUrl: this.imageUrl(),
      difficulty: this.difficulty() || null,
    };

    switch (this.type()) {
      case 'MULTIPLE_CHOICE':
        base.choices = this.mcChoices().map(c => ({ text: c.text.trim(), correct: c.correct }));
        break;
      case 'IDENTIFICATION':
        base.answer = [this.identAnswer().trim()];
        break;
      case 'TRUE_FALSE':
        base.answer = [this.tfAnswer()];
        break;
    }

    this.questionService.create(base).subscribe({
      next: _ => {
        this.toasts.success('Question added');
        this.saving.set(false);
        if (createAnother) {
          this.resetForm();
          // Keep the category + type sticky
          this.selectedCategoryId.set(base.categoryId);
          this.type.set(base.type as FabType);
        } else {
          this.close();
        }
      },
      error: err => {
        this.saving.set(false);
        this.toasts.error(err?.error?.message || 'Could not add question');
      }
    });
  }
}
