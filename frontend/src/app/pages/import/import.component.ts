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

  // --- JSON (plain) ---
  rawJson = '';
  loading = signal(false);
  error = signal<string | null>(null);
  success = signal<string | null>(null);

  // --- Bundle (ZIP with questions.json + images/) ---
  bundleFile: File | null = null;
  bundleLoading = signal(false);
  bundleError = signal<string | null>(null);
  bundleSuccess = signal<string | null>(null);
  bundleWarnings = signal<string[]>([]);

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

  // --- Bundle flow ---
  onBundleChosen(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    this.bundleFile = file ?? null;
    this.bundleError.set(null);
    this.bundleSuccess.set(null);
    this.bundleWarnings.set([]);
    if (file && !file.name.toLowerCase().endsWith('.zip')) {
      this.bundleError.set('Please pick a .zip file.');
      this.bundleFile = null;
    }
  }

  submitBundle(): void {
    if (!this.bundleFile) {
      this.bundleError.set('Choose a .zip bundle first.');
      return;
    }
    this.bundleLoading.set(true);
    this.bundleError.set(null);
    this.bundleSuccess.set(null);
    this.bundleWarnings.set([]);

    this.importService.importBundle(this.bundleFile).subscribe({
      next: res => {
        this.bundleLoading.set(false);
        this.bundleSuccess.set(
          `✅ Imported ${res.imported} question(s) into "${res.category}". ` +
          `${res.imagesExtracted} image${res.imagesExtracted === 1 ? '' : 's'} extracted.`
        );
        this.bundleWarnings.set(res.warnings ?? []);
        this.bundleFile = null;
        const input = document.querySelector<HTMLInputElement>('#bundle-input');
        if (input) input.value = '';
      },
      error: err => {
        this.bundleLoading.set(false);
        this.bundleError.set(err?.error?.message ?? err?.error ?? 'Bundle import failed. Check your ZIP structure.');
      }
    });
  }

  goToCategories(): void {
    this.router.navigate(['/categories']);
  }
}
