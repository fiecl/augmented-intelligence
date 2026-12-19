import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StreakService } from '../../services/streak.service';
import { HeatmapCell } from '../../models/heatmap.model';

interface DayCell {
  date: string;
  minutes: number;
  intensity: number; // 0..4
  weekday: number;   // 0=Sun..6=Sat
  weekIndex: number; // 0=oldest col
}

/**
 * GitHub-style study-time heatmap.
 * Shows the last 180 days as a 26-week by 7-day grid.
 */
@Component({
  selector: 'app-study-heatmap',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './study-heatmap.component.html',
  styleUrl: './study-heatmap.component.scss'
})
export class StudyHeatmapComponent implements OnInit {
  private readonly streak = inject(StreakService);

  cells = signal<DayCell[]>([]);
  totalMinutes = signal(0);
  activeDays = signal(0);

  readonly days = 182; // 26 weeks
  readonly weeks = Math.ceil(this.days / 7);

  ngOnInit(): void {
    this.streak.heatmap(this.days).subscribe({
      next: data => this.build(data),
      error: () => this.build([])
    });
  }

  private build(data: HeatmapCell[]): void {
    const byDate = new Map<string, number>();
    let total = 0;
    let active = 0;
    for (const c of data) {
      byDate.set(c.date, c.minutes);
      total += c.minutes;
      if (c.minutes > 0) active++;
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(today);
    start.setDate(start.getDate() - (this.days - 1));

    // Align start to Sunday
    const alignBack = start.getDay();
    start.setDate(start.getDate() - alignBack);

    const cells: DayCell[] = [];
    const cursor = new Date(start);
    let weekIndex = 0;
    while (cursor <= today) {
      const iso = cursor.toISOString().split('T')[0];
      const minutes = byDate.get(iso) ?? 0;
      cells.push({
        date: iso,
        minutes,
        intensity: this.intensityFor(minutes),
        weekday: cursor.getDay(),
        weekIndex
      });
      cursor.setDate(cursor.getDate() + 1);
      if (cursor.getDay() === 0) weekIndex++;
    }

    this.cells.set(cells);
    this.totalMinutes.set(total);
    this.activeDays.set(active);
  }

  private intensityFor(mins: number): number {
    if (mins === 0) return 0;
    if (mins < 10) return 1;
    if (mins < 25) return 2;
    if (mins < 60) return 3;
    return 4;
  }

  tooltipFor(d: DayCell): string {
    if (d.minutes === 0) return `${d.date} — no study`;
    return `${d.date} — ${d.minutes} min`;
  }
}
