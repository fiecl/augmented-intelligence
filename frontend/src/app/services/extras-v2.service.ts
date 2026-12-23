import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AchievementModel, AchievementCatalogItem, SearchResult, StudyPlan, CategoryMastery, WeeklyGoal, Leech, HeatmapCell, TrendSeries } from '../models/extras-v2.model';

@Injectable({ providedIn: 'root' })
export class ExtrasV2Service {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  search(q: string, limit = 25): Observable<SearchResult[]> {
    return this.http.get<SearchResult[]>(`${this.base}/api/search/questions`, { params: { q, limit } });
  }
  weeklyGoal(): Observable<WeeklyGoal> { return this.http.get<WeeklyGoal>(`${this.base}/api/goal/weekly`); }
  setWeeklyGoal(goal: number): Observable<WeeklyGoal> {
    return this.http.put<WeeklyGoal>(`${this.base}/api/goal/weekly`, { goal });
  }
  studyPlan(categoryId: number): Observable<StudyPlan> {
    return this.http.get<StudyPlan>(`${this.base}/api/study-plan/category/${categoryId}`);
  }
  mastery(): Observable<CategoryMastery[]> { return this.http.get<CategoryMastery[]>(`${this.base}/api/mastery`); }
  earnedAchievements(): Observable<AchievementModel[]> { return this.http.get<AchievementModel[]>(`${this.base}/api/achievements`); }
  achievementCatalog(): Observable<AchievementCatalogItem[]> { return this.http.get<AchievementCatalogItem[]>(`${this.base}/api/achievements/catalog`); }

  leeches(limit = 20): Observable<Leech[]> { return this.http.get<Leech[]>(`${this.base}/api/leeches`, { params: { limit } }); }
  heatmap(days = 182): Observable<HeatmapCell[]> { return this.http.get<HeatmapCell[]>(`${this.base}/api/activity/heatmap`, { params: { days } }); }
  accuracyTrends(days = 84): Observable<TrendSeries[]> { return this.http.get<TrendSeries[]>(`${this.base}/api/trends/accuracy`, { params: { days } }); }

}