import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Category } from '../models/category.model';
import { QuestionMistakeStats } from '../models/mistake-stats.model';
import { QuestionAnalytics } from '../models/question-analytics.model';
import { CategoryMistakeSummary } from '../models/category-mistake-summary.model';
import { UpdateCategoryRequest } from '../models/question-detail.model';

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/categories`;

  list(): Observable<Category[]> {
    return this.http.get<Category[]>(this.baseUrl);
  }

  get(id: number): Observable<Category> {
    return this.http.get<Category>(`${this.baseUrl}/${id}`);
  }

  create(req: {
    name: string;
    description?: string | null;
    timeLimitMinutes?: number | null;
    favorite?: boolean;
    examDate?: string | null;
    parentId?: number | null;
  }): Observable<Category> {
    return this.http.post<Category>(this.baseUrl, req);
  }

  update(id: number, req: UpdateCategoryRequest): Observable<Category> {
    return this.http.put<Category>(`${this.baseUrl}/${id}`, req);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  /** Download the category's full question bank as an importable JSON file. */
  duplicate(id: number): Observable<Category> {
    return this.http.post<Category>(`${this.baseUrl}/${id}/duplicate`, {});
  }

  mistakeStats(id: number): Observable<QuestionMistakeStats[]> {
    return this.http.get<QuestionMistakeStats[]>(`${this.baseUrl}/${id}/mistake-stats`);
  }

  questionAnalyticsAll(): Observable<QuestionAnalytics[]> {
    return this.http.get<QuestionAnalytics[]>(`${environment.apiBaseUrl}/api/questions/analytics/all`);
  }

  questionAnalytics(id: number): Observable<QuestionAnalytics[]> {
    return this.http.get<QuestionAnalytics[]>(`${this.baseUrl}/${id}/question-analytics`);
  }

  mostWrongedInCategory(id: number, limit = 20): Observable<number[]> {
    return this.http.get<number[]>(`${this.baseUrl}/${id}/most-wronged`, { params: { limit } });
  }

  mistakeSummary(): Observable<CategoryMistakeSummary[]> {
    return this.http.get<CategoryMistakeSummary[]>(`${this.baseUrl}/mistake-summary`);
  }

  setFavorite(id: number, favorite: boolean): Observable<Category> {
    return this.http.patch<Category>(`${this.baseUrl}/${id}/favorite`, { favorite });
  }

  favoriteQuestionCount(): Observable<{ count: number }> {
    return this.http.get<{ count: number }>(`${this.baseUrl}/favorites/count`);
  }

  exportJson(id: number): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.baseUrl}/${id}/export`, {
      responseType: 'blob',
      observe: 'response'
    });
  }
}
