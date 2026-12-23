import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ExtrasService } from '../../services/extras.service';
import { DailyGoal } from '../../models/daily-goal.model';
import { ExtrasV2Service } from '../../services/extras-v2.service';
import { WeeklyGoal } from '../../models/extras-v2.model';

@Component({
  host: { style: 'display: inline-flex; align-items: center;' },
  selector: 'app-daily-goal-ring',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './daily-goal-ring.component.html',
  styleUrl: './daily-goal-ring.component.scss'
})
export class DailyGoalRingComponent implements OnInit {
  private readonly extras = inject(ExtrasService);
  private readonly extrasV2 = inject(ExtrasV2Service);
  goal = signal<DailyGoal | null>(null);
  weekly = signal<WeeklyGoal | null>(null);
  editing = signal(false);
  newGoal = 20;

  readonly radius = 26;
  readonly circumference = 2 * Math.PI * this.radius;

  ngOnInit(): void { this.refresh(); }

  refresh(): void {
    this.extras.todayGoal().subscribe({
      next: g => { this.goal.set(g); this.newGoal = g.dailyGoal; }
    });
    this.extrasV2.weeklyGoal().subscribe({
      next: w => this.weekly.set(w),
      error: () => {}
    });
  }

  dashOffset(): number {
    const g = this.goal();
    if (!g) return this.circumference;
    return this.circumference * (1 - g.pctComplete);
  }

  openEdit(): void {
    const g = this.goal(); if (!g) return;
    this.newGoal = g.dailyGoal;
    this.editing.set(true);
  }
  save(): void {
    if (this.newGoal < 1 || this.newGoal > 500) return;
    this.extras.setGoal(this.newGoal).subscribe({
      next: g => { this.goal.set(g); this.editing.set(false); }
    });
  }
  cancel(): void { this.editing.set(false); }
}
