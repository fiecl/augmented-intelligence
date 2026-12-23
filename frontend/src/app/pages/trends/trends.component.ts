import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ExtrasV2Service } from '../../services/extras-v2.service';
import { TrendSeries } from '../../models/extras-v2.model';

@Component({
  selector: 'app-trends',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './trends.component.html',
  styleUrl: './trends.component.scss'
})
export class TrendsComponent implements OnInit {
  private readonly extras = inject(ExtrasV2Service);

  series = signal<TrendSeries[]>([]);
  loading = signal(true);
  days = signal<number>(84);
  selectedIds = signal<Set<number>>(new Set());

  readonly palette = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#14b8a6'];

  readonly filteredSeries = computed(() => {
    const sel = this.selectedIds();
    const all = this.series();
    if (sel.size === 0) return all;
    return all.filter(s => sel.has(s.categoryId));
  });

  readonly allWeekBuckets = computed(() => {
    const set = new Set<string>();
    this.series().forEach(s => s.points.forEach(p => set.add(p.bucketStart)));
    return Array.from(set).sort();
  });

  // SVG dimensions
  readonly W = 760;
  readonly H = 340;
  readonly padL = 44;
  readonly padR = 16;
  readonly padT = 20;
  readonly padB = 36;

  xOf(bucketStart: string): number {
    const buckets = this.allWeekBuckets();
    if (buckets.length <= 1) return this.padL + (this.W - this.padL - this.padR) / 2;
    const idx = buckets.indexOf(bucketStart);
    const range = this.W - this.padL - this.padR;
    return this.padL + (idx / (buckets.length - 1)) * range;
  }
  yOf(accuracy: number): number {
    const range = this.H - this.padT - this.padB;
    return this.padT + (1 - accuracy) * range;
  }
  colorFor(index: number): string { return this.palette[index % this.palette.length]; }

  pathFor(s: TrendSeries): string {
    if (s.points.length === 0) return '';
    return s.points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${this.xOf(p.bucketStart)} ${this.yOf(p.accuracy)}`)
      .join(' ');
  }

  ngOnInit(): void { this.reload(); }

  reload(): void {
    this.loading.set(true);
    this.extras.accuracyTrends(this.days()).subscribe({
      next: data => {
        this.series.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  toggleCategory(id: number): void {
    const next = new Set(this.selectedIds());
    if (next.has(id)) next.delete(id); else next.add(id);
    this.selectedIds.set(next);
  }
  isSelected(id: number): boolean {
    return this.selectedIds().size === 0 || this.selectedIds().has(id);
  }

  gridLines(): number[] { return [0.25, 0.50, 0.75, 1.0]; }
  formatWeek(iso: string): string {
    const d = new Date(iso + 'T00:00:00Z');
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }
  xTicks(): string[] {
    const buckets = this.allWeekBuckets();
    if (buckets.length <= 6) return buckets;
    // Downsample to ~6 ticks
    const step = Math.ceil(buckets.length / 6);
    return buckets.filter((_, i) => i % step === 0);
  }
}
