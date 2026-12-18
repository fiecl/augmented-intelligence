import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { tap } from 'rxjs';

export interface StudyTime { today: number; thisWeek: number; allTime: number; }

/**
 * Tracks minutes of active studying (exam/flashcard pages). Posts an incremental
 * heartbeat to the backend every minute, and on page close/leave.
 */
@Injectable({ providedIn: 'root' })
export class StudyTrackerService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/streak`;
  readonly totals = signal<StudyTime | null>(null);

  private intervalId: ReturnType<typeof setInterval> | null = null;
  private pendingSeconds = 0;

  start(): void {
    if (this.intervalId) return;
    // Every 60s, post one minute of activity (coarse-grained but server-authoritative)
    this.intervalId = setInterval(() => {
      this.pendingSeconds += 60;
      if (this.pendingSeconds >= 60) {
        const whole = Math.floor(this.pendingSeconds / 60);
        this.pendingSeconds -= whole * 60;
        this.postMinutes(whole);
      }
    }, 60_000);
  }

  stop(): void {
    if (this.intervalId) { clearInterval(this.intervalId); this.intervalId = null; }
  }

  refreshTotals(): void {
    this.http.get<StudyTime>(`${this.baseUrl}/study-time`)
      .pipe(tap(t => this.totals.set(t)))
      .subscribe({ error: () => {} });
  }

  private postMinutes(n: number): void {
    this.http.post(`${this.baseUrl}/study-time`, { minutes: n })
      .subscribe({ error: () => {} });
  }
}
