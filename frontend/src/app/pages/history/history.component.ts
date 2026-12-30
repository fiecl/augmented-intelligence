import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ExamService } from '../../services/exam.service';
import { ExamSessionDto } from '../../models/exam.model';
import { GeographyService, GeographyScoreDto } from '../../services/geography.service';

/**
 * A unified "history row" — either a real exam session or a geography round,
 * surfaced together so the user sees one timeline of what they've practiced.
 */
export interface HistoryRow {
  kind: 'EXAM' | 'GEOGRAPHY';
  sessionId: number | null;  // null for geography rows
  categoryName: string;
  startedAt: string;
  completedAt: string | null;
  totalQuestions: number;
  correctCount: number;
  pointsEarned: number;
  pointsPossible: number;
  mode: string;
  // Geography-only extras
  region?: string;
  viewMode?: string;
  durationSeconds?: number;
  geoScoreId?: number;
}

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, RouterLink],
  templateUrl: './history.component.html',
  styleUrl: './history.component.scss'
})
export class HistoryComponent implements OnInit {
  private readonly examService = inject(ExamService);
  private readonly geoService = inject(GeographyService);

  rows = signal<HistoryRow[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);

  // Filters
  searchText = signal('');
  categoryFilter = signal<string>('ALL');
  statusFilter = signal<'ALL' | 'COMPLETED' | 'IN_PROGRESS'>('ALL');
  kindFilter = signal<'ALL' | 'EXAM' | 'GEOGRAPHY'>('ALL');
  modeFilter = signal<'ALL' | 'ACTUAL' | 'PRACTICE' | 'QUICKFIRE'>('ALL');

  // Session field compat so the template reads like before
  sessions = computed<HistoryRow[]>(() => this.rows());

  categoryOptions = computed<string[]>(() => {
    const set = new Set<string>();
    for (const r of this.rows()) if (r.categoryName) set.add(r.categoryName);
    return Array.from(set).sort();
  });

  filtered = computed<HistoryRow[]>(() => {
    const q = this.searchText().trim().toLowerCase();
    const cat = this.categoryFilter();
    const st = this.statusFilter();
    const k = this.kindFilter();
    const m = this.modeFilter();
    return this.rows().filter(r => {
      if (k !== 'ALL' && r.kind !== k) return false;
      if (m !== 'ALL') {
        if (r.kind !== 'EXAM') return false;        // mode filter only applies to exam rows
        if (r.mode !== m) return false;
      }
      if (cat !== 'ALL' && r.categoryName !== cat) return false;
      if (st === 'COMPLETED' && !r.completedAt) return false;
      if (st === 'IN_PROGRESS' && r.completedAt) return false;
      if (q && !(r.categoryName || '').toLowerCase().includes(q)) return false;
      return true;
    });
  });

  // KPI stats (whole-history, not filtered)
  totalSessions = computed(() => this.rows().length);
  totalCompleted = computed(() => this.rows().filter(r => r.completedAt).length);
  avgAccuracy = computed(() => {
    const done = this.rows().filter(r => r.completedAt && r.pointsPossible);
    if (done.length === 0) return 0;
    const acc = done.reduce((sum, r) => sum + (r.pointsEarned / (r.pointsPossible || 1)), 0) / done.length;
    return Math.round(acc * 100);
  });
  bestScore = computed(() => {
    let best = 0;
    for (const r of this.rows()) {
      if (r.pointsPossible) {
        const pct = Math.round((r.pointsEarned / r.pointsPossible) * 100);
        if (pct > best) best = pct;
      }
    }
    return best;
  });

  ngOnInit(): void {
    forkJoin({
      exams: this.examService.history().pipe(catchError(() => of([] as ExamSessionDto[]))),
      geos:  this.geoService.recent().pipe(catchError(() => of([] as GeographyScoreDto[]))),
    }).subscribe({
      next: ({ exams, geos }) => {
        const examRows: HistoryRow[] = exams.map(s => ({
          kind: 'EXAM',
          sessionId: s.sessionId,
          categoryName: s.categoryName,
          startedAt: s.startedAt,
          completedAt: s.completedAt,
          totalQuestions: s.totalQuestions,
          correctCount: s.correctCount,
          pointsEarned: Number(s.pointsEarned ?? 0),
          pointsPossible: Number(s.pointsPossible ?? 0),
          mode: s.mode,
        }));
        const geoRows: HistoryRow[] = geos.map(g => ({
          kind: 'GEOGRAPHY',
          sessionId: null,
          categoryName: `🌍 Geography — ${this.friendlyGeoMode(g.mode)} (${this.friendlyRegion(g.region)})`,
          startedAt: g.playedAt,
          completedAt: g.playedAt, // geography rounds are immediate — played & completed are the same
          totalQuestions: g.totalCount,
          correctCount: g.correctCount,
          pointsEarned: g.correctCount,
          pointsPossible: g.totalCount,
          mode: g.mode,
          region: g.region,
          viewMode: g.viewMode,
          durationSeconds: g.durationSeconds,
          geoScoreId: g.id,
        }));
        const combined = [...examRows, ...geoRows].sort((a, b) =>
          new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
        );
        this.rows.set(combined);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Could not load history.');
      }
    });
  }

  private friendlyGeoMode(m: string): string {
    switch (m) {
      case 'NAME_THIS': return 'Name country';
      case 'FIND_THIS': return 'Find on map';
      case 'FLAG_ID': return 'Flag ID';
      case 'OUTLINE_ID': return 'Outline ID';
      default: return m;
    }
  }
  private friendlyRegion(r: string): string {
    return r.charAt(0).toUpperCase() + r.slice(1).toLowerCase();
  }

  percent(r: HistoryRow): number {
    const possible = r.pointsPossible;
    const earned = r.pointsEarned;
    return possible > 0 ? Math.round((earned / possible) * 100) : 0;
  }

  /** Human-friendly label for the mode shown on each row's chip. */
  modeLabel(r: HistoryRow): string {
    if (r.kind === 'GEOGRAPHY') return '🌍 Geography';
    switch (r.mode) {
      case 'ACTUAL':       return '🎯 Exam';
      case 'PRACTICE':     return '📝 Practice';
      case 'QUICKFIRE':    return '⚡ QuickFire';
      case 'SIMULATION':   return '🎓 Simulation';
      case 'INTERLEAVED':  return '🔀 Interleaved';
      case 'LEECH_REVIEW': return '🩹 Leech review';
      default:             return r.mode || '?';
    }
  }
  /** CSS class suffix for the mode chip's color. */
  modeChipClass(r: HistoryRow): string {
    if (r.kind === 'GEOGRAPHY') return 'info';
    switch (r.mode) {
      case 'ACTUAL':    return 'danger';   // red = exam, it's "the real thing"
      case 'PRACTICE':  return 'success';  // green = practice, low-stakes learning
      case 'QUICKFIRE': return 'warning';  // amber = fast-paced
      default:          return '';
    }
  }

    scoreBand(pct: number): string {
    if (pct >= 90) return 'excellent';
    if (pct >= 75) return 'good';
    if (pct >= 60) return 'fair';
    return 'poor';
  }

  deleteSession(r: HistoryRow): void {
    if (r.kind === 'EXAM') {
      if (r.sessionId == null) return;
      if (!confirm(`Delete this ${r.categoryName} session from your history?`)) return;
      this.examService.deleteSession(r.sessionId).subscribe({
        next: () => this.rows.update(list => list.filter(x => !(x.kind === 'EXAM' && x.sessionId === r.sessionId))),
        error: () => this.error.set('Could not delete session.')
      });
    } else {
      // Geography round: no delete endpoint today — hide client-side only.
      if (!confirm('Hide this geography round? (Server-side delete not available yet.)')) return;
      this.rows.update(list => list.filter(x => !(x.kind === 'GEOGRAPHY' && x.geoScoreId === r.geoScoreId)));
    }
  }

  clearFilters(): void {
    this.searchText.set('');
    this.categoryFilter.set('ALL');
    this.statusFilter.set('ALL');
    this.kindFilter.set('ALL');
    this.modeFilter.set('ALL');
  }
}
