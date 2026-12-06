import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ImportService } from '../../services/import.service';

@Component({
  selector: 'app-import',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './import.component.html',
  styleUrl: './import.component.scss'
})
export class ImportComponent {
  private readonly importService = inject(ImportService);
  private readonly router = inject(Router);

  rawJson = '';
  loading = signal(false);
  error = signal<string | null>(null);
  success = signal<string | null>(null);

  onFileChosen(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => (this.rawJson = reader.result as string);
    reader.readAsText(file);
  }

  submit(): void {
    if (!this.rawJson.trim()) {
      this.error.set('Paste or upload some JSON first.');
      return;
    }

    let payload: unknown;
    try {
      payload = JSON.parse(this.rawJson);
    } catch (e) {
      this.error.set('That is not valid JSON.');
      return;
    }

    this.loading.set(true);
    this.error.set(null);
    this.success.set(null);

    this.importService.importQuestions(payload).subscribe({
      next: res => {
        this.loading.set(false);
        this.success.set(`Imported ${res.imported} question(s) into "${res.category}".`);
        this.rawJson = '';
      },
      error: err => {
        this.loading.set(false);
        this.error.set(err?.error?.message ?? 'Import failed. Check the JSON format.');
      }
    });
  }

  goToCategories(): void {
    this.router.navigate(['/categories']);
  }
}
