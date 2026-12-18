import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CategoryService } from '../../services/category.service';
import { Category } from '../../models/category.model';
import { ExamMode } from '../../models/exam.model';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [CommonModule, NgTemplateOutlet, FormsModule, RouterLink],
  templateUrl: './categories.component.html',
  styleUrl: './categories.component.scss'
})
export class CategoriesComponent implements OnInit {
  private readonly categoryService = inject(CategoryService);
  private readonly router = inject(Router);

  categories = signal<Category[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);
  exporting = signal<number | null>(null);
  searchText = signal<string>('');
  favoriteQuestionsTotal = signal<number>(0);

  /** User's chosen question count per category; null = "All". */
  limits: Record<number, number | null> = {};

  /** Filter by name/description + partition favorites to the top. */
  readonly filteredCategories = computed<Category[]>(() => {
    const term = this.searchText().trim().toLowerCase();
    const all = this.categories();
    if (!term) return all;
    return all.filter(c =>
      c.name.toLowerCase().includes(term) ||
      (c.description ?? '').toLowerCase().includes(term)
    );
  });

  readonly favoriteCategories = computed(() => this.filteredCategories().filter(c => c.favorite));
  readonly otherCategories    = computed(() => this.filteredCategories().filter(c => !c.favorite));

  ngOnInit(): void {
    this.reload();
    this.refreshFavCount();
  }

  reload(): void {
    this.loading.set(true);
    this.categoryService.list().subscribe({
      next: cats => {
        this.categories.set(cats);
        for (const c of cats) if (!(c.id in this.limits)) this.limits[c.id] = null;
        this.loading.set(false);
      },
      error: () => { this.loading.set(false); this.error.set('Could not load categories.'); }
    });
  }

  refreshFavCount(): void {
    this.categoryService.favoriteQuestionCount().subscribe({
      next: r => this.favoriteQuestionsTotal.set(r.count),
      error: () => { /* non-critical */ }
    });
  }

  limitOptions(category: Category): (number | null)[] {
    const presets: (number | null)[] = [5, 10, 20, 50].filter(n => n < category.questionCount);
    return [...presets, null];
  }

  limitLabel(opt: number | null, category: Category): string {
    return opt === null ? `All (${category.questionCount})` : `${opt} questions`;
  }

  start(category: Category, mode: ExamMode): void {
    const limit = this.limits[category.id];
    this.router.navigate(['/exam', category.id, mode], {
      queryParams: limit != null ? { limit } : {}
    });
  }

  /** Review only this category's favorited questions (always practice mode). */
  reviewFlagged(category: Category): void {
    this.router.navigate(['/exam', category.id, 'PRACTICE'], {
      queryParams: { flagged: '1' }
    });
  }

  /** Review every favorited question across all categories. */
  randomMix(): void {
    this.router.navigate(['/exam', 'all', 'PRACTICE'], { queryParams: { limit: 10 } });
  }

  reviewFlaggedAll(): void {
    this.router.navigate(['/exam', 'all', 'PRACTICE'], {
      queryParams: { flagged: '1' }
    });
  }

  flashcards(category: Category): void {
    this.router.navigate(['/flashcards', category.id]);
  }

  manage(category: Category): void {
    this.router.navigate(['/manage', category.id]);
  }

  toggleFavorite(category: Category): void {
    this.categoryService.setFavorite(category.id, !category.favorite).subscribe({
      next: updated => {
        this.categories.update(list => list.map(c => c.id === updated.id ? updated : c));
      },
      error: err => this.error.set(err?.error?.message ?? 'Could not update favorite.')
    });
  }

  export(category: Category): void {
    this.exporting.set(category.id);
    this.categoryService.exportJson(category.id).subscribe({
      next: resp => {
        const blob = resp.body ?? new Blob();
        const filename = this.deriveFilename(resp.headers.get('Content-Disposition'))
                      ?? this.safeFilename(category.name);
        this.triggerDownload(blob, filename);
        this.exporting.set(null);
      },
      error: err => {
        this.exporting.set(null);
        this.error.set(err?.error?.message ?? 'Export failed.');
      }
    });
  }

  private deriveFilename(header: string | null): string | null {
    if (!header) return null;
    const m = header.match(/filename\*?=(?:UTF-\d+''|")?([^";]+)/i);
    return m ? decodeURIComponent(m[1].replace(/"/g, '')) : null;
  }

  private safeFilename(name: string): string {
    const slug = name.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '');
    return (slug || 'category') + '.json';
  }

  private triggerDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
