import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { tap } from 'rxjs';

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  totalDays: number;
  studiedToday: boolean;
}

@Injectable({ providedIn: 'root' })
export class StreakService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/streak`;

  readonly summary = signal<StreakSummary | null>(null);

  refresh(): void {
    this.http.get<StreakSummary>(this.baseUrl).pipe(
      tap(s => this.summary.set(s))
    ).subscribe({ error: () => {} });
  }
}
