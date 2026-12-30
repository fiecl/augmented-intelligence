import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { StreakService } from '../../services/streak.service';
import { ExamService } from '../../services/exam.service';
import { ExtrasV2Service } from '../../services/extras-v2.service';
import { CategoryMastery, AchievementModel, HeatmapCell } from '../../models/extras-v2.model';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss'
})
export class ProfileComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly streakService = inject(StreakService);
  private readonly examService = inject(ExamService);
  private readonly extras = inject(ExtrasV2Service);
  private readonly router = inject(Router);

  username = computed(() => this.auth.currentUser() ?? 'you');
  loading = signal(true);

  // Pulled from various endpoints
  stats = signal<any>(null);
  streak = signal<{ currentStreak: number; longestStreak: number; studiedToday: boolean } | null>(null);
  mastery = signal<CategoryMastery[]>([]);
  achievements = signal<AchievementModel[]>([]);
  heatmap = signal<HeatmapCell[]>([]);

  // Derived
  readonly initials = computed(() => {
    const u = this.username() || '';
    return u.slice(0, 2).toUpperCase();
  });

  readonly totalCategoriesStudied = computed(() => this.mastery().length);

  readonly masteredCount = computed(() =>
    this.mastery().filter(m => m.level === 'MASTERED').length
  );

  readonly proficientCount = computed(() =>
    this.mastery().filter(m => m.level === 'PROFICIENT').length
  );

  readonly recentActiveDays = computed(() => {
    // How many of the last 30 days have at least 1 answer
    const last30 = this.heatmap().slice(-30);
    return last30.filter(c => (c.count ?? 0) > 0).length;
  });

  readonly joinedLabel = signal<string>('—');  // will fill if we have a /me endpoint later

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    // Fire all requests in parallel; each handles its own errors
    this.examService.history().subscribe({
      next: history => {
        const total = history.length;
        const completed = history.filter(h => h.completedAt != null).length;
        const answered = history.reduce((sum, h) => sum + (h.totalQuestions ?? 0), 0);
        const correct = history.reduce((sum, h) => sum + (h.correctCount ?? 0), 0);
        this.stats.set({
          totalSessions: total,
          completedSessions: completed,
          totalAnswered: answered,
          overallAccuracy: answered > 0 ? correct / answered : 0
        });
      },
      error: () => {}
    });

    const summary = this.streakService.summary();
    if (summary) this.streak.set(summary);

    this.extras.mastery().subscribe({
      next: m => { this.mastery.set(m); this.loading.set(false); },
      error: () => this.loading.set(false)
    });

    this.extras.earnedAchievements().subscribe({
      next: a => this.achievements.set(a),
      error: () => {}
    });

    this.extras.heatmap(90).subscribe({
      next: h => this.heatmap.set(h),
      error: () => {}
    });
  }

  logout(): void {
    this.auth.logout();
  }
}
