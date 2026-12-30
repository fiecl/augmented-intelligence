import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ReportService } from '../../services/report.service';
import { QuestionReport } from '../../models/question-report.model';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, RouterLink],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss'
})
export class ReportsComponent implements OnInit {
  private readonly reportService = inject(ReportService);
  private readonly toastService = inject(ToastService);

  reports = signal<QuestionReport[]>([]);
  loading = signal(true);

  // Filters
  searchText = signal('');
  reasonFilter = signal<string>('ALL');

  readonly reasonLabels: Record<string, string> = {
    TYPO: '✏️ Typo',
    WRONG_ANSWER: '❌ Wrong answer',
    UNCLEAR: '❓ Unclear',
    OUTDATED: '📅 Outdated',
    OTHER: '📝 Other'
  };

  readonly reasonIcons: Record<string, string> = {
    TYPO: '✏️', WRONG_ANSWER: '❌', UNCLEAR: '❓', OUTDATED: '📅', OTHER: '📝'
  };

  // Count by reason for the KPI tiles
  countBy = computed<Record<string, number>>(() => {
    const out: Record<string, number> = { ALL: 0, TYPO: 0, WRONG_ANSWER: 0, UNCLEAR: 0, OUTDATED: 0, OTHER: 0 };
    for (const r of this.reports()) {
      out['ALL']++;
      out[r.reason] = (out[r.reason] ?? 0) + 1;
    }
    return out;
  });

  filtered = computed<QuestionReport[]>(() => {
    const q = this.searchText().trim().toLowerCase();
    const re = this.reasonFilter();
    return this.reports().filter(r => {
      if (re !== 'ALL' && r.reason !== re) return false;
      if (q) {
        const hay = `${r.questionText ?? ''} ${r.details ?? ''} ${r.categoryName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.reportService.listOpen().subscribe({
      next: list => { this.reports.set(list); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  resolve(r: QuestionReport): void {
    this.reportService.resolve(r.id).subscribe({
      next: () => {
        this.reports.update(list => list.filter(x => x.id !== r.id));
        this.toastService.success('✅ Marked resolved');
      },
      error: () => this.toastService.error('Could not resolve')
    });
  }

  reasonLabel(r: string): string { return this.reasonLabels[r] ?? r; }
  reasonIcon(r: string): string { return this.reasonIcons[r] ?? '📝'; }
  reasonClass(r: string): string { return 'reason-' + r.toLowerCase().replace('_', '-'); }

  clearFilters(): void {
    this.searchText.set('');
    this.reasonFilter.set('ALL');
  }
}
