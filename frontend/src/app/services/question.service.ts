import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  CreateQuestionRequest,
  QuestionDetail,
  UpdateQuestionRequest
} from '../models/question-detail.model';
import { ScoringMode } from '../models/exam.model';

export interface BatchUpdateFields {
  favorite?: boolean;
  points?: number;
  scoringMode?: ScoringMode;
  difficulty?: string | null;
  categoryId?: number;
}

@Injectable({ providedIn: 'root' })
export class QuestionService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api`;

  listByCategory(categoryId: number): Observable<QuestionDetail[]> {
    return this.http.get<QuestionDetail[]>(`${this.baseUrl}/categories/${categoryId}/questions`);
  }

  /** All favorited questions of a given type owned by the user, across every category. */
  listByIds(ids: number[]): Observable<QuestionDetail[]> {
    const params = new HttpParams().set('ids', ids.join(','));
    return this.http.get<QuestionDetail[]>(`${this.baseUrl}/questions/by-ids`, { params });
  }

  listFavoriteByType(type: string): Observable<QuestionDetail[]> {
    const params = new HttpParams().set('type', type);
    return this.http.get<QuestionDetail[]>(
      `${this.baseUrl}/questions/favorites`,
      { params }
    );
  }

  get(id: number): Observable<QuestionDetail> {
    return this.http.get<QuestionDetail>(`${this.baseUrl}/questions/${id}`);
  }

  create(req: CreateQuestionRequest): Observable<QuestionDetail> {
    return this.http.post<QuestionDetail>(`${this.baseUrl}/questions`, req);
  }

  update(id: number, req: UpdateQuestionRequest): Observable<QuestionDetail> {
    return this.http.put<QuestionDetail>(`${this.baseUrl}/questions/${id}`, req);
  }

  mostWrongedAll(limit = 20): Observable<number[]> {
    return this.http.get<number[]>(`${this.baseUrl}/questions/most-wronged`, { params: { limit } });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/questions/${id}`);
  }

  setFavorite(id: number, favorite: boolean): Observable<QuestionDetail> {
    return this.http.patch<QuestionDetail>(`${this.baseUrl}/questions/${id}/favorite`, { favorite });
  }

  batchDelete(ids: number[]): Observable<{ deleted: number; failedIds: number[] }> {
    return this.http.post<{ deleted: number; failedIds: number[] }>(
      `${this.baseUrl}/questions/batch-delete`, { ids }
    );
  }

  batchUpdate(ids: number[], fields: BatchUpdateFields): Observable<{ updated: number }> {
    return this.http.post<{ updated: number }>(
      `${this.baseUrl}/questions/batch-update`, { ids, ...fields }
    );
  }
}
