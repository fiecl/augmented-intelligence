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

  // User's chosen question count per category; null = "All"
  limits: Record<number, number | null> = {};

  ngOnInit(): void {
    this.categoryService.list().subscribe({
      next: cats => {
        this.categories.set(cats);
        // Default each category to "All"
        for (const c of cats) this.limits[c.id] = null;
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Could not load categories.');
      }
    });
  }

  /** Dropdown options for a category: 5, 10, 20, 50 (filtered to < total), and null for "All". */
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
}
