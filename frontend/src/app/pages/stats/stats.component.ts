import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { StudyHeatmapComponent } from '../../components/study-heatmap/study-heatmap.component';
import { RouterLink } from '@angular/router';
import { ExamService } from '../../services/exam.service';
import { PdfExportService } from '../../services/pdf-export.service';
import { ExtrasV2Service } from '../../services/extras-v2.service';
import { StreakService } from '../../services/streak.service';
import { StudyTrackerService } from '../../services/study-tracker.service';
import { CategoryBreakdown, SessionPoint, Stats } from '../../models/stats.model';

@Component({
  selector: 'app-stats',
  standalone: true,
  imports: [CommonModule, RouterLink, StudyHeatmapComponent, DatePipe, DecimalPipe],
  templateUrl: './stats.component.html',
  styleUrl: './stats.component.scss'
})
export class StatsComponent implements OnInit {
  private readonly examService = inject(ExamService);
  private readonly pdfService = inject(PdfExportService);
  private readonly extrasV2 = inject(ExtrasV2Service);
  private readonly streakService = inject(StreakService);
  exportingReport = signal(false);
  readonly studyTracker = inject(StudyTrackerService);

  stats = signal<Stats | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);

  // Chart dims
  readonly chartWidth = 720;
  readonly chartHeight = 240;
  readonly padding = { top: 16, right: 20, bottom: 32, left: 40 };

  readonly chartPoints = computed(() => this.stats()?.sessionsOverTime ?? []);

  /** Build SVG path for the line of scorePercent over time. */
  readonly linePath = computed(() => {
    const pts = this.chartPoints();
    if (pts.length === 0) return '';
    const { x, y } = this.scales(pts);
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(p.scorePercent)}`).join(' ');
  });

  /** Build SVG circles (one per session). */
  readonly dotPositions = computed(() => {
    const pts = this.chartPoints();
    if (pts.length === 0) return [];
    const { x, y } = this.scales(pts);
    return pts.map((p, i) => ({
      cx: x(i),
      cy: y(p.scorePercent),
      point: p
    }));
  });

  /** Y-axis grid lines (0 / 25 / 50 / 75 / 100 %). */
  readonly yTicks = [0, 25, 50, 75, 100];
  yTickPos(v: number): number {
    const inner = this.chartHeight - this.padding.top - this.padding.bottom;
    return this.padding.top + inner * (1 - v / 100);
  }

  ngOnInit(): void {
    this.studyTracker.refreshTotals();
    this.examService.stats().subscribe({
      next: s => { this.stats.set(s); this.loading.set(false); },
      error: err => {
        this.loading.set(false);
        this.error.set(err?.error?.message ?? 'Could not load stats.');
      }
    });
  }

  private scales(pts: SessionPoint[]) {
    const innerW = this.chartWidth - this.padding.left - this.padding.right;
    const innerH = this.chartHeight - this.padding.top - this.padding.bottom;
    const n = pts.length;
    const stepX = n > 1 ? innerW / (n - 1) : 0;
    const x = (i: number) => this.padding.left + (n > 1 ? i * stepX : innerW / 2);
    const y = (v: number) => this.padding.top + innerH * (1 - Math.max(0, Math.min(100, v)) / 100);
    return { x, y };
  }

  trackByCat(_: number, c: CategoryBreakdown) { return c.categoryId; }

  formatMinutes(mins: number): string {
    if (mins < 60) return `${mins}m`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m === 0 ? `${h}h` : `${h}h ${m}m`;
  }
  trackByPoint(_: number, p: SessionPoint) { return p.sessionId; }

  async downloadReport(): Promise<void> {
    this.exportingReport.set(true);
    try {
      // Pull mastery + streak summary in parallel
      const [mastery] = await Promise.all([
        new Promise<any[]>(resolve => this.extrasV2.mastery().subscribe({ next: v => resolve(v), error: () => resolve([]) }))
      ]);
      await this.pdfService.exportStudyReport({
        username: 'You',  // auth service could inject real name
        overallStats: this.stats(),
        streakSummary: this.streakService.summary() ?? null,
        masteryList: mastery
      });
    } finally {
      this.exportingReport.set(false);
    }
  }
}