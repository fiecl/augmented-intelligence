import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ExtrasV2Service } from '../../services/extras-v2.service';
import { HeatmapCell } from '../../models/extras-v2.model';

@Component({
  selector: 'app-heatmap',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './heatmap.component.html',
  styleUrl: './heatmap.component.scss'
})
export class HeatmapComponent implements OnInit {
  private readonly extras = inject(ExtrasV2Service);

  cells = signal<HeatmapCell[]>([]);
  loading = signal(true);
  days = signal<number>(182);
  hovered = signal<HeatmapCell | null>(null);

  readonly weeks = computed(() => {
    // Organize cells into columns of 7 days (Sun..Sat). Leading days of the first week may be empty.
    const cells = this.cells();
    if (cells.length === 0) return [] as (HeatmapCell | null)[][];
    const first = new Date(cells[0].date + 'T00:00:00Z');
    const leadingBlanks = first.getUTCDay();  // 0=Sun..6=Sat
    const padded: (HeatmapCell | null)[] = [];
    for (let i = 0; i < leadingBlanks; i++) padded.push(null);
    for (const c of cells) padded.push(c);
    const weeks: (HeatmapCell | null)[][] = [];
    for (let i = 0; i < padded.length; i += 7) {
      weeks.push(padded.slice(i, i + 7));
    }
    return weeks;
  });

  readonly maxCount = computed(() => Math.max(1, ...this.cells().map(c => Number(c.count) || 0)));

  readonly totalQuestions = computed(() => this.cells().reduce((s, c) => s + Number(c.count || 0), 0));
  readonly activeDays = computed(() => this.cells().filter(c => Number(c.count) > 0).length);
  readonly bestDay = computed(() => {
    let best: HeatmapCell | null = null;
    for (const c of this.cells()) {
      if (!best || Number(c.count) > Number(best.count)) best = c;
    }
    return best;
  });

  ngOnInit(): void { this.reload(); }

  reload(): void {
    this.loading.set(true);
    this.extras.heatmap(this.days()).subscribe({
      next: cells => { this.cells.set(cells); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  intensityClass(cell: HeatmapCell | null): string {
    if (!cell) return 'blank';
    const c = Number(cell.count) || 0;
    if (c === 0) return 'empty';
    const max = this.maxCount();
    const ratio = c / max;
    if (ratio < 0.25) return 'low';
    if (ratio < 0.5) return 'med';
    if (ratio < 0.75) return 'high';
    return 'peak';
  }

  formatDate(iso: string): string {
    const d = new Date(iso + 'T00:00:00Z');
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  }

  monthLabels(): { label: string; column: number }[] {
    const weeks = this.weeks();
    const labels: { label: string; column: number }[] = [];
    let lastMonth = -1;
    for (let w = 0; w < weeks.length; w++) {
      const firstCell = weeks[w].find(c => c != null);
      if (!firstCell) continue;
      const d = new Date(firstCell.date + 'T00:00:00Z');
      const m = d.getUTCMonth();
      if (m !== lastMonth) {
        labels.push({ label: d.toLocaleDateString(undefined, { month: 'short' }), column: w });
        lastMonth = m;
      }
    }
    return labels;
  }
}
