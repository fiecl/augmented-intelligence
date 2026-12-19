import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CategoryService } from '../../services/category.service';
import { CsvImportService } from '../../services/csv-import.service';
import { Category } from '../../models/category.model';
import { CsvImportResult } from '../../models/csv-import.model';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-import-csv',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './import-csv.component.html',
  styleUrl: './import-csv.component.scss'
})
export class ImportCsvComponent implements OnInit {
  private readonly categoryService = inject(CategoryService);
  private readonly importService = inject(CsvImportService);
  private readonly router = inject(Router);
  private readonly toastService = inject(ToastService);

  categories = signal<Category[]>([]);
  selectedCategoryId: number | null = null;
  csvText = '';
  loading = signal(false);
  result = signal<CsvImportResult | null>(null);

  readonly example = `type,question,correct_answer,choices,explanation,hint,difficulty,points,scoring_mode
MULTIPLE_CHOICE,What is the capital of France?,,"Paris|*London|Rome|Madrid",Wait — correct is Paris (marked with *),,EASY,1,BINARY
MULTIPLE_CHOICE,What is 2+2?,,"3|*4|5|22",,,EASY,1,BINARY
TRUE_FALSE,The sun is a star.,TRUE,,,,,1,BINARY
IDENTIFICATION,Capital of Japan?,Tokyo,,,Starts with T,MEDIUM,1,BINARY
ENUMERATION,Name three primary colors,"Red|Yellow|Blue",,,,,3,PARTIAL`;

  ngOnInit(): void {
    this.categoryService.list().subscribe({
      next: list => {
        this.categories.set(list);
        if (list.length > 0) this.selectedCategoryId = list[0].id;
      }
    });
  }

  loadExample(): void {
    this.csvText = this.example;
  }

  loadFile(evt: Event): void {
    const file = (evt.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { this.csvText = reader.result as string; };
    reader.readAsText(file);
  }

  submit(): void {
    if (this.selectedCategoryId == null || !this.csvText.trim()) return;
    this.loading.set(true);
    this.result.set(null);
    this.importService.importCsv({
      categoryId: this.selectedCategoryId,
      csv: this.csvText
    }).subscribe({
      next: r => {
        this.result.set(r);
        this.loading.set(false);
        if (r.questionsCreated > 0) {
          this.toastService.success(`✅ Imported ${r.questionsCreated} question(s)`);
        }
      },
      error: err => {
        this.loading.set(false);
        this.toastService.error(err?.error?.message ?? 'Import failed');
      }
    });
  }
}
