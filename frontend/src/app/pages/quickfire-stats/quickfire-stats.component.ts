import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { CategoryService } from '../../services/category.service';
import { Category } from '../../models/category.model';
import { QuickFireSession, QuickFireQuestionStat } from '../../models/quickfire-stats.model';

@Component({
  selector: 'app-quickfire-stats',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './quickfire-stats.component.html',
  styleUrl: './quickfire-stats.component.scss'
})
export class QuickFireStatsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly categoryService = inject(CategoryService);

  categoryId = 0;
  category = signal<Category | null>(null);
  sessions = signal<QuickFireSession[]>([]);
  qStats = signal<QuickFireQuestionStat[]>([]);
  loading = signal(true);

  readonly bestAccuracy = computed(() => {
    const s = this.sessions();
    return s.length === 0 ? 0 : Math.max(...s.map(x => x.accuracy));
  });
  readonly avgAccuracy = computed(() => {
    const s = this.sessions();
    return s.length === 0 ? 0 : s.reduce((a, b) => a + b.accuracy, 0) / s.length;
  });
  readonly totalAttempts = computed(() => this.sessions().length);
  readonly questionsNeverMastered = computed(() =>
    this.qStats().filter(q => q.totalAttempts > 0 && q.wrongRate > 0.5).length
  );

  ngOnInit(): void {
    this.categoryId = Number(this.route.snapshot.paramMap.get('categoryId'));
    if (!this.categoryId) { this.router.navigate(['/categories']); return; }
    this.categoryService.get(this.categoryId).subscribe({
      next: c => this.category.set(c)
    });
    const base = environment.apiBaseUrl;
    this.http.get<QuickFireSession[]>(`${base}/api/quickfire/sessions/category/${this.categoryId}`).subscribe({
      next: list => this.sessions.set(list)
    });
    this.http.get<QuickFireQuestionStat[]>(`${base}/api/quickfire/question-stats/category/${this.categoryId}`).subscribe({
      next: list => { this.qStats.set(list); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  severity(q: QuickFireQuestionStat): 'hot' | 'warm' | 'cool' | 'empty' {
    if (q.totalAttempts === 0) return 'empty';
    if (q.wrongRate >= 0.5) return 'hot';
    if (q.wrongRate >= 0.25) return 'warm';
    return 'cool';
  }

  durationFor(s: QuickFireSession): string {
    if (!s.completedAt) return '—';
    const diff = (Date.parse(s.completedAt) - Date.parse(s.startedAt)) / 1000;
    const m = Math.floor(diff / 60); const sec = Math.floor(diff % 60);
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
  }

  openSession(s: QuickFireSession): void {
    this.router.navigate(['/history', s.sessionId]);
  }

  relativeTime(iso: string): string {
    const diff = Date.now() - Date.parse(iso);
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24);
    if (d < 30) return `${d}d ago`;
    const mo = Math.floor(d / 30);
    return `${mo}mo ago`;
  }
}
