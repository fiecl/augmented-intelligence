import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CategoryService } from '../../services/category.service';
import { Category } from '../../models/category.model';
import { ExamMode } from '../../models/exam.model';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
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

  // User's chosen question count per category; null = "All"
  limits: Record<number, number | null> = {};

  ngOnInit(): void {
    this.categoryService.list().subscribe({
      next: cats => {
        this.categories.set(cats);
        for (const c of cats) this.limits[c.id] = null;
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Could not load categories.');
      }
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

  manage(category: Category): void {
    this.router.navigate(['/manage', category.id]);
  }

  export(category: Category): void {
    this.exporting.set(category.id);
    this.categoryService.exportJson(category.id).subscribe({
      next: resp => {
        const blob = resp.body ?? new Blob();
        // Use the Content-Disposition filename when present, else derive from the category name
        let filename = this.deriveFilename(resp.headers.get('Content-Disposition'))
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
