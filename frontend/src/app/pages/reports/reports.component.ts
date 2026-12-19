import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ReportService } from '../../services/report.service';
import { QuestionReport } from '../../models/question-report.model';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss'
})
export class ReportsComponent implements OnInit {
  private readonly reportService = inject(ReportService);
  private readonly toastService = inject(ToastService);

  reports = signal<QuestionReport[]>([]);
  loading = signal(true);

  readonly reasonLabels: Record<string, string> = {
    TYPO: '✏️ Typo',
    WRONG_ANSWER: '❌ Wrong answer',
    UNCLEAR: '❓ Unclear',
    OUTDATED: '📅 Outdated',
    OTHER: '📝 Other'
  };

  ngOnInit(): void {
    this.load();
  }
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
}
