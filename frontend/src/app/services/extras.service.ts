import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { DailyGoal } from '../models/daily-goal.model';
import { BankHealth } from '../models/bank-health.model';

@Injectable({ providedIn: 'root' })
export class ExtrasService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  todayGoal(): Observable<DailyGoal> {
    return this.http.get<DailyGoal>(`${this.base}/api/goal/today`);
  }
  setGoal(goal: number): Observable<DailyGoal> {
    return this.http.put<DailyGoal>(`${this.base}/api/goal`, { goal });
  }

  bankHealth(): Observable<BankHealth> {
    return this.http.get<BankHealth>(`${this.base}/api/bank-health`);
  }

  dailyPick(limit = 10): Observable<number[]> {
    return this.http.get<number[]>(`${this.base}/api/daily-pick`, { params: { limit } });
  }

  // Drill
  saveDrillScore(req: { correctCount: number; totalAnswered: number; durationSeconds: number }): Observable<any> {
    return this.http.post(`${this.base}/api/drill/scores`, req);
  }
  bestDrillScores(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/api/drill/scores/best`);
  }
}
