import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  CreateQuestionRequest,
  QuestionDetail,
  UpdateQuestionRequest
} from '../models/question-detail.model';

@Injectable({ providedIn: 'root' })
export class QuestionService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api`;

  listByCategory(categoryId: number): Observable<QuestionDetail[]> {
    return this.http.get<QuestionDetail[]>(`${this.baseUrl}/categories/${categoryId}/questions`);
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

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/questions/${id}`);
  }
}
